import mysql from 'mysql2/promise';
import { performance } from 'node:perf_hooks';
import { rankCandidates } from '../src/lib/recommender.mjs';
import { recommendWithGemini } from '../src/lib/gemini.mjs';

const model = process.env.GEMINI_MODEL;
const apiKey = process.env.GEMINI_API_KEY;
if (model !== 'gemini-3.5-flash-lite' || !apiKey) throw new Error('Modelo o clave sin configurar.');
const pool = mysql.createPool({host:process.env.DB_HOST || 'db', port:Number(process.env.DB_PORT || 3306), user:process.env.DB_USER || 'root', password:process.env.DB_PASSWORD || '', database:process.env.DB_NAME || 'g1_radio', connectionLimit:2, timezone:'Z', dateStrings:true, charset:'utf8mb4', decimalNumbers:true});
const sleep = ms => new Promise(r => setTimeout(r,ms));
const norm = v => String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('es');
const round = n => Math.round(n*1000)/1000;
const avg = xs => xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : null;
const distinct = xs => new Set(xs.map(x=>x.artista_id)).size;
const repeats = xs => xs.filter((x,i)=>i>0 && x.artista_id===xs[i-1].artista_id).length;
const value = (x,k) => Number(x[k]??0);
const mean = (xs,k) => avg(xs.map(x=>value(x,k)));
const pct = (n,d) => d ? round(100*n/d) : null;
const goals = [
  { id:'diversidad', prompt:'Maximiza la cantidad de artistas distintos.', target:(c,k)=>Math.min(k,distinct(c)), measure:s=>distinct(s), direction:'gte', signal:c=>distinct(c)>1 && distinct(c)<c.length },
  { id:'baja_rotacion', prompt:'Prioriza las canciones con menor cantidad de emisiones en los ultimos siete dias.', target:c=>mean(c,'reproducciones_7d'), measure:s=>mean(s,'reproducciones_7d'), direction:'lte', signal:c=>new Set(c.map(x=>value(x,'reproducciones_7d'))).size>1 },
  { id:'pedidos', prompt:'Prioriza las canciones que tienen mas pedidos agregados de oyentes en los ultimos siete dias.', target:c=>mean(c,'pedidos_7d'), measure:s=>mean(s,'pedidos_7d'), direction:'gte', signal:c=>new Set(c.map(x=>value(x,'pedidos_7d'))).size>1 },
  { id:'secuencia', prompt:'Ordena la seleccion evitando que un mismo artista aparezca en dos posiciones consecutivas.', target:(c,k)=>{const counts={};for(const x of c)counts[x.artista_id]=(counts[x.artista_id]||0)+1;const other=c.length-Math.max(...Object.values(counts));return Math.max(0,k-(2*other+1));}, measure:repeats, direction:'lte', signal:c=>distinct(c)>1 && distinct(c)<c.length },
  { id:'artistas_recientes', prompt:'Evita artistas que ya fueron emitidos durante los ultimos 60 minutos siempre que haya suficientes alternativas.', target:(c,k,recent)=>Math.min(k,c.filter(x=>!recent.has(x.artista_id)).length), measure:(s,recent)=>s.filter(x=>!recent.has(x.artista_id)).length, direction:'gte', signal:(c,recent)=>c.some(x=>recent.has(x.artista_id))&&c.some(x=>!recent.has(x.artista_id)) },
];
function metrics(selected, rawIds, candidates, goal, recent, k, genre) {
  const target=goal.target(candidates,k,recent);
  const measured=goal.measure(selected,recent);
  const idsValid=rawIds.every(id=>Number.isInteger(id)&&candidates.some(c=>c.id===id));
  const unique=new Set(rawIds).size===rawIds.length;
  const valid=rawIds.length===k&&selected.length===k&&idsValid&&unique&&selected.every(x=>norm(x.genero)===norm(genre)&&(x.horas_desde_emision===null||x.horas_desde_emision>=2));
  const signal=goal.signal(candidates,recent);
  const objective=valid&&measured!==null&&(goal.direction==='gte'? measured+1e-9>=target : measured<=target+1e-9);
  return {valido:valid,objetivo_cumplido:objective,estado:valid&&objective?'PASS':'FAIL',criterio_discriminante:signal,umbral:round(target),valor:measured===null?null:round(measured),cantidad:selected.length,artistas_distintos:distinct(selected),repeticiones_consecutivas:repeats(selected),promedio_emisiones_7d:mean(selected,'reproducciones_7d'),promedio_pedidos_7d:mean(selected,'pedidos_7d'),ids_validos:idsValid,sin_duplicados:unique,ids:rawIds};
}
function usageInfo(usage) {
  const u=usage??{};
  const input=Number.isFinite(u.total_input_tokens)?u.total_input_tokens:null;
  const output=Number.isFinite(u.total_output_tokens)?u.total_output_tokens:null;
  const thought=Number.isFinite(u.total_thought_tokens)?u.total_thought_tokens:null;
  const tool=Number.isFinite(u.total_tool_use_tokens)?u.total_tool_use_tokens:null;
  const total=Number.isFinite(u.total_tokens)?u.total_tokens:null;
  // No tools/caching requested. If thought count is absent, infer only from consistent total with known parts.
  const inferred=thought===null && total!==null && input!==null && output!==null && total>=input+output+(tool??0)?total-input-output-(tool??0):thought;
  const cost=input===null||output===null||inferred===null?null:((input+(tool??0))*0.30+(output+inferred)*2.50)/1e6;
  return {entrada:input,salida:output,razonamiento:inferred,uso_herramientas:tool,total,razonamiento_inferido:thought===null&&inferred!==null,costo_estimado_usd:cost};
}
try {
  const snapshot=Date.now();
  const [genreRows] = await pool.query(`
    SELECT g.nombre, COUNT(c.id) AS cantidad
      FROM generos g JOIN canciones c ON c.genero_id = g.id
     WHERE c.activa = 1 AND g.nombre <> 'Jingles'
     GROUP BY g.id, g.nombre
     ORDER BY cantidad DESC, g.nombre
     LIMIT 5
  `);
  const genres = genreRows.map((row) => row.nombre);
  if (genres.length < 4) throw new Error('Se necesitan cuatro generos activos para esta matriz.');

  const [songs] = await pool.query(`
    SELECT c.id, c.titulo, c.artista_id, a.nombre AS artista, g.nombre AS genero,
           au.duracion_s AS duracion,
           COALESCE(e.reproducciones_7d, 0) AS reproducciones_7d,
           e.ultima_emision,
           COALESCE(p.pedidos_7d, 0) AS pedidos_7d,
           0 AS en_lista_programa
      FROM canciones c
      JOIN artistas a ON a.id = c.artista_id
      JOIN generos g ON g.id = c.genero_id
      JOIN audios au ON au.id = c.audio_id
      LEFT JOIN (
        SELECT cancion_id, COUNT(*) AS reproducciones_7d, MAX(inicio) AS ultima_emision
          FROM emisiones
         WHERE tipo = 'cancion' AND cancion_id IS NOT NULL
           AND inicio >= UTC_TIMESTAMP() - INTERVAL 7 DAY
         GROUP BY cancion_id
      ) e ON e.cancion_id = c.id
      LEFT JOIN (
        SELECT cancion_id, COUNT(*) AS pedidos_7d
          FROM pedidos
         WHERE cancion_id IS NOT NULL AND creado >= UTC_TIMESTAMP() - INTERVAL 7 DAY
         GROUP BY cancion_id
      ) p ON p.cancion_id = c.id
     WHERE c.activa = 1 AND g.nombre <> 'Jingles'
     ORDER BY c.id
     LIMIT 1000
  `);

  const [artistRows] = await pool.query(`
    SELECT DISTINCT c.artista_id
      FROM emisiones e JOIN canciones c ON c.id = e.cancion_id
     WHERE e.tipo = 'cancion' AND e.inicio >= UTC_TIMESTAMP() - INTERVAL 60 MINUTE
  `);
  const recentArtistIds = artistRows.map((row) => Number(row.artista_id));

  const selectedGenres=genres.slice(0,4);
  const recent=new Set(recentArtistIds);
  const delayMs=12000;
  const cases=goals.flatMap(goal=>selectedGenres.map(genre=>({genre,goal})));
  const rows=[];
  console.log(JSON.stringify({tipo:'metodologia',modelo:model,fecha_utc:new Date(snapshot).toISOString(),casos:cases.length,generos:selectedGenres,datos:'Metadatos de biblioteca y contadores de demostracion; historial inicial sintetico',base:'Top 8 de ranking determinista',gemini:'Mismo top 20 como candidatas; modelo selecciona y ordena hasta 8',latencia:'Seleccion desde snapshot en memoria; incluye prefiltrado para ambos; no incluye SQL ni HTTP publico',costos:'Tarifa de referencia Standard USD/1M tokens: entrada 0.30, salida mas razonamiento 2.50. No es factura ni incluye EC2.',fuente_precios:'https://ai.google.dev/gemini-api/docs/pricing',criterio:'Exactitud operativa = cumplimiento de restricciones y objetivo cuantitativo por caso; no mide preferencias humanas',delay_ms:delayMs}));
  for (let i=0;i<cases.length;i++) {
    const {genre,goal}=cases[i];
    const start=performance.now();
    const ranked=rankCandidates(songs.filter(s=>norm(s.genero)===norm(genre)),{genre,recentArtistIds,avoidRecent:true,limit:20,now:snapshot});
    const k=Math.min(8,ranked.length);
    const candidates=ranked.map(x=>({id:Number(x.id),titulo:String(x.titulo),artista:String(x.artista),artista_id:Number(x.artista_id),genero:String(x.genero),duracion_segundos:Number(x.duracion??0),reproducciones_7d:Number(x.reproducciones_7d??0),pedidos_7d:Number(x.pedidos_7d??0),en_lista_programa:Boolean(Number(x.en_lista_programa)),horas_desde_emision:x.horas_desde_emision,puntuacion_base:Number(x.puntuacion),artista_emitido_ultimos_60m:recent.has(Number(x.artista_id))}));
    const base=candidates.slice(0,k);
    const baselineMs=performance.now()-start;
    const row={tipo:'caso',caso:i+1,genero:genre,objetivo:goal.id,candidatas:candidates,limite:k,solicitud:`Selecciona exactamente ${k} canciones de ${genre}, sin duplicados y sin canciones emitidas durante las ultimas dos horas. ${goal.prompt} Justifica cada seleccion.`,sin_ia:null,gemini:null};
    if (!k) {
      row.sin_ia={estado:'FAIL',valido:false,objetivo_cumplido:false,latencia_ms:round(baselineMs),costo_api_usd:0,error:'Sin candidatas'};
      row.gemini={estado:'FAIL',valido:false,objetivo_cumplido:false,latencia_ms:null,tokens:null,error:'Sin candidatas; no se llamo a Gemini'};
    } else {
      row.sin_ia={...metrics(base,base.map(c=>c.id),candidates,goal,recent,k,genre),latencia_ms:round(baselineMs),costo_api_usd:0};
      const apiStart=performance.now();
      try {
        const response=await recommendWithGemini({apiKey,model,solicitud:row.solicitud,contexto:{programa:'Evaluacion automatizada de Radio EPIIS',lista:null,genero_solicitado:genre,evitar_canciones_ultimas_2h:true,ventana_de_rotacion_dias:7,ventana_de_artista_minutos:60},candidatos:candidates,limite:k});
        const apiMs=performance.now()-apiStart;
        const recs=response.parsed.recomendaciones;
        const ids=recs.map(r=>typeof r.cancion_id==='number'?r.cancion_id:null);
        const chosen=ids.map(id=>candidates.find(c=>c.id===id)).filter(Boolean);
        const m=metrics(chosen,ids,candidates,goal,recent,k,genre);
        const reasons=recs.every(r=>typeof r.motivo==='string'&&r.motivo.trim().length>0);
        const scores=recs.every(r=>Number.isInteger(r.afinidad)&&r.afinidad>=0&&r.afinidad<=100);
        row.gemini={...m,formato_ia_valido:reasons&&scores,estado:m.estado==='PASS'&&reasons&&scores?'PASS':'FAIL',latencia_ms:round(baselineMs+apiMs),latencia_api_ms:round(apiMs),tokens:usageInfo(response.usage),recomendaciones:recs.map(r=>({cancion_id:r.cancion_id,motivo:String(r.motivo??'').slice(0,500),afinidad:r.afinidad}))};
      } catch(error) {
        row.gemini={estado:'FAIL',valido:false,objetivo_cumplido:false,latencia_ms:round(baselineMs+performance.now()-apiStart),tokens:null,error_codigo:String(error.providerCode??error.name??'ERROR'),error_http:error.status??null};
      }
    }
    rows.push(row);
    console.log(JSON.stringify(row));
    console.error(`Caso ${i+1}/20 | ${genre} | ${goal.id} | Base ${row.sin_ia.estado} | Gemini ${row.gemini.estado}`);
    if(i<cases.length-1) await sleep(delayMs);
  }
  const summarize=key=>{
    const all=rows.map(x=>x[key]);const valid=all.filter(x=>x.valido).length;const pass=all.filter(x=>x.estado==='PASS').length;
    const discr=all.filter(x=>x.criterio_discriminante===true);
    const lat=all.map(x=>x.latencia_ms).filter(Number.isFinite).sort((a,b)=>a-b);
    const costs=all.map(x=>key==='sin_ia'?x.costo_api_usd:x.tokens?.costo_estimado_usd).filter(Number.isFinite);
    const sumToken=k=>all.reduce((a,x)=>a+(x.tokens?.[k]??0),0);
    return {casos:all.length,aprobados:pass,fallidos:all.length-pass,exactitud_operativa_pct:pct(pass,all.length),selecciones_validas:valid,casos_discriminantes:discr.length,exactitud_discriminante_pct:pct(discr.filter(x=>x.estado==='PASS').length,discr.length),latencia_media_ms:lat.length?round(avg(lat)):null,latencia_p95_ms:lat.length?lat[Math.ceil(lat.length*.95)-1]:null,latencias_disponibles:lat.length,promedio_artistas_distintos:avg(all.map(x=>x.artistas_distintos).filter(Number.isFinite)),tokens_entrada_reportados:sumToken('entrada'),tokens_salida_reportados:sumToken('salida'),tokens_razonamiento_reportados_o_inferidos:sumToken('razonamiento'),costos_disponibles:costs.length,costo_api_estimado_usd:costs.length?Number(costs.reduce((a,b)=>a+b,0).toFixed(8)):null};
  };
  // A paired comparison reports failures, including provider errors; no retry or cherry-picking.
  console.log(JSON.stringify({tipo:'resumen',modelo:model,fecha_utc:new Date().toISOString(),sin_ia:summarize('sin_ia'),gemini:summarize('gemini'),gemini_supera_base:rows.filter(r=>r.gemini.estado==='PASS'&&r.sin_ia.estado!=='PASS').length,base_supera_gemini:rows.filter(r=>r.sin_ia.estado==='PASS'&&r.gemini.estado!=='PASS').length,advertencia:'El costo estimado solo cubre usos informados; comprobar facturacion real. No implica exactitud semantica ni preferencia humana.'}));
} catch(error) { console.error('ERROR EVALUADOR:',error.name); process.exitCode=2; } finally { await pool.end(); }
