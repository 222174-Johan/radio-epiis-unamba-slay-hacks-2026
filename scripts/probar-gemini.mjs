import mysql from 'mysql2/promise';
import { rankCandidates } from '../src/lib/recommender.mjs';
import { recommendWithGemini } from '../src/lib/gemini.mjs';

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
if (!apiKey) {
  console.error('ERROR: falta GEMINI_API_KEY en el entorno del contenedor.');
  process.exit(2);
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'g1_radio',
  connectionLimit: 2,
  timezone: 'Z',
  dateStrings: true,
  charset: 'utf8mb4',
  decimalNumbers: true,
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const norm = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('es');

const templates = [
  (g) => `Selecciona canciones de ${g} con variedad de artistas y explica por que encajan con el programa.`,
  (g) => `Para ${g}, evita canciones emitidas recientemente y prioriza las de menor rotacion semanal.`,
  (g) => `Prepara una secuencia de ${g} que considere los pedidos agregados de los ultimos siete dias.`,
  (g) => `Elige ${g} para mantener variedad musical sin repetir el mismo artista de forma consecutiva.`,
  (g) => `Organiza una seleccion de ${g} adecuada para una radio universitaria y justifica cada tema con sus metadatos.`,
];

try {
  const [genreRows] = await pool.query(`
    SELECT g.nombre, COUNT(c.id) AS cantidad
      FROM generos g JOIN canciones c ON c.genero_id = g.id
     WHERE c.activa = 1 AND g.nombre <> 'Jingles'
     GROUP BY g.id, g.nombre
     ORDER BY cantidad DESC, g.nombre
     LIMIT 5
  `);
  const genres = genreRows.map((row) => row.nombre);
  if (!genres.length) throw new Error('No hay generos con canciones activas en MySQL.');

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
  const delayMs = Math.max(0, Number(process.env.GEMINI_TEST_DELAY_MS ?? 12000));
  const caseCount = Math.max(1, Math.min(20, Number(process.env.GEMINI_TEST_COUNT) || 20));
  const cases = Array.from({ length: caseCount }, (_, i) => ({
    number: i + 1,
    genre: genres[i % genres.length],
    request: templates[Math.floor(i / genres.length) % templates.length](genres[i % genres.length]),
    avoidRecent: i % 2 === 0,
  }));

  const results = [];
  for (const item of cases) {
    const ranked = rankCandidates(songs.filter((song) => norm(song.genero) === norm(item.genre)), {
      genre: item.genre,
      recentArtistIds,
      avoidRecent: item.avoidRecent,
      limit: 20,
    });
    if (!ranked.length) {
      results.push({ caso: item.number, estado: 'FAIL', motivo: `Sin candidatas para ${item.genre}` });
      continue;
    }

    const candidates = ranked.map((song) => ({
      id: Number(song.id),
      titulo: String(song.titulo),
      artista: String(song.artista),
      genero: String(song.genero),
      duracion_segundos: Number(song.duracion ?? 0),
      reproducciones_7d: Number(song.reproducciones_7d ?? 0),
      pedidos_7d: Number(song.pedidos_7d ?? 0),
      en_lista_programa: Number(song.en_lista_programa ?? 0) === 1,
      horas_desde_emision: song.horas_desde_emision,
      puntuacion_base: Number(song.puntuacion ?? 0),
    }));

    const start = Date.now();
    try {
      const response = await recommendWithGemini({
        apiKey,
        model,
        solicitud: item.request,
        contexto: {
          programa: 'Prueba automatizada de Radio EPIIS',
          lista: null,
          genero_solicitado: item.genre,
          evitar_canciones_ultimas_2h: item.avoidRecent,
          ventana_de_rotacion_dias: 7,
          ventana_de_artista_minutos: 60,
        },
        candidatos: candidates,
        limite: 8,
      });

      const recommendations = response.parsed.recomendaciones;
      const ids = recommendations.map((r) => Number(r.cancion_id));
      const allowed = new Set(candidates.map((c) => c.id));
      const unique = new Set(ids).size === ids.length;
      const known = ids.every((id) => allowed.has(id));
      const reasons = recommendations.every((r) => typeof r.motivo === 'string' && r.motivo.trim().length > 0);
      const scores = recommendations.every((r) => Number.isInteger(Number(r.afinidad)) && Number(r.afinidad) >= 0 && Number(r.afinidad) <= 100);
      const countOk = recommendations.length > 0 && recommendations.length <= 8;
      const pass = unique && known && reasons && scores && countOk;
      results.push({
        caso: item.number,
        estado: pass ? 'PASS' : 'FAIL',
        genero: item.genre,
        latencia_ms: Date.now() - start,
        candidatas: candidates.length,
        recomendadas: recommendations.length,
        ids_validos: known,
        sin_duplicados: unique,
        motivos: reasons,
        afinidades: scores,
        tokens_entrada: response.usage?.total_input_tokens ?? null,
        tokens_salida: response.usage?.total_output_tokens ?? null,
      });
    } catch (error) {
      results.push({ caso: item.number, estado: 'FAIL', genero: item.genre, latencia_ms: Date.now() - start, error: error.message });
    }

    const last = results[results.length - 1];
    console.log(JSON.stringify(last));
    if (item.number < cases.length && delayMs) await sleep(delayMs);
  }

  const passed = results.filter((r) => r.estado === 'PASS').length;
  const failed = results.length - passed;
  console.log(JSON.stringify({
    resumen: true,
    proveedor: 'Google Gemini API',
    modelo: model,
    api: 'Interactions API',
    casos: results.length,
    aprobados: passed,
    fallidos: failed,
    porcentaje: Math.round((passed / results.length) * 100),
    delay_entre_consultas_ms: delayMs,
    fecha_utc: new Date().toISOString(),
  }));
  if (failed) process.exitCode = 1;
} catch (error) {
  console.error(`ERROR: ${error.message}`);
  process.exitCode = 2;
} finally {
  await pool.end();
}
