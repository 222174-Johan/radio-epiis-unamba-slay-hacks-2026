/**
 * Radio EPIIS - motor de recomendacion contextual explicable.
 * No es un LLM ni un modelo entrenado: pondera contenido, rotacion,
 * actualidad y pedidos reales disponibles en MySQL.
 */
const normalizar = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('es');

function edadHoras(valor, ahora) {
  if (!valor) return Number.POSITIVE_INFINITY;
  const ms = valor instanceof Date
    ? valor.getTime()
    : typeof valor === 'number'
      ? valor
      : Date.parse(String(valor).includes('T') ? String(valor) : `${String(valor).replace(' ', 'T')}Z`);
  return Number.isFinite(ms) ? Math.max(0, (ahora - ms) / 3600000) : Number.POSITIVE_INFINITY;
}

export function rankCandidates(candidates, options = {}) {
  const ahora = Number(options.now ?? Date.now());
  const genero = normalizar(options.genre);
  const evitarRecientes = options.avoidRecent !== false;
  const artistasRecientes = new Set((options.recentArtistIds ?? []).map(Number));
  const limite = Math.min(20, Math.max(1, Number(options.limit ?? 8) || 8));

  return (candidates ?? []).map((c) => {
    const horas = edadHoras(c.ultima_emision, ahora);
    if (evitarRecientes && horas < 2) return null;

    let score = 0;
    const razones = [];
    const coincideGenero = genero && normalizar(c.genero) === genero;
    const coincideLista = Number(c.en_lista_programa ?? 0) === 1;

    if (genero && coincideGenero) {
      score += 35;
      razones.push('Coincide con el género solicitado');
    } else if (!genero && coincideLista) {
      score += 30;
      razones.push('Pertenece a la lista del contexto radial');
    }

    if (coincideLista) {
      score += 25;
      if (genero) razones.push('Pertenece a la lista del programa actual');
    }

    const reproducciones = Math.max(0, Number(c.reproducciones_7d ?? 0));
    const rotacion = Math.max(0, 20 - Math.min(5, reproducciones) * 4);
    score += rotacion;
    if (rotacion >= 12) razones.push('Baja rotación durante los últimos 7 días');
    else if (rotacion >= 8) razones.push('Rotación moderada durante los últimos 7 días');

    let actualidad = 0;
    if (!Number.isFinite(horas) || horas >= 24) actualidad = 20;
    else if (horas >= 6) actualidad = 15;
    else if (horas >= 2) actualidad = 8;
    score += actualidad;
    if (actualidad >= 15) razones.push('No se emitió en las últimas 6 horas');
    else if (actualidad > 0) razones.push('Cumple el intervalo mínimo de descanso');

    const pedidos = Math.max(0, Number(c.pedidos_7d ?? 0));
    const bonoPedidos = Math.min(5, pedidos * 2);
    score += bonoPedidos;
    if (bonoPedidos > 0) razones.push('Tiene pedidos recientes de oyentes');

    const artistaReciente = artistasRecientes.has(Number(c.artista_id));
    if (artistaReciente) {
      score -= 15;
      razones.push('Se reduce la prioridad para evitar repetir artista');
    }

    return {
      ...c,
      puntuacion: Math.max(0, Math.min(100, Math.round(score))),
      razones,
      horas_desde_emision: Number.isFinite(horas) ? Math.round(horas * 10) / 10 : null,
    };
  }).filter(Boolean).sort((a, b) =>
    b.puntuacion - a.puntuacion ||
    Number(a.reproducciones_7d ?? 0) - Number(b.reproducciones_7d ?? 0) ||
    (b.horas_desde_emision ?? Number.MAX_SAFE_INTEGER) - (a.horas_desde_emision ?? Number.MAX_SAFE_INTEGER) ||
    String(a.titulo).localeCompare(String(b.titulo), 'es') ||
    Number(a.id) - Number(b.id)
  ).slice(0, limite);
}
