import test from 'node:test';
import assert from 'node:assert/strict';
import { rankCandidates } from '../src/lib/recommender.mjs';

const NOW = Date.parse('2026-12-06T12:00:00Z');
const song = (id, extra = {}) => ({
  id, titulo: `Canción ${id}`, artista_id: id, artista: `Artista ${id}`, genero: 'Huayno',
  reproducciones_7d: 0, ultima_emision: null, pedidos_7d: 0, en_lista_programa: 0, ...extra,
});
const rank = (songs, options = {}) => rankCandidates(songs, { now: NOW, ...options });

test('01 prioriza el género solicitado', () => {
  const r = rank([song(1, { genero: 'Cumbia' }), song(2, { genero: 'Huayno' })], { genre: 'Huayno' });
  assert.equal(r[0].id, 2);
});
test('02 aumenta la puntuación de la lista del programa', () => {
  const r = rank([song(1), song(2, { en_lista_programa: 1 })]);
  assert.equal(r[0].id, 2);
});
test('03 favorece canciones con menor rotación', () => {
  const r = rank([song(1, { reproducciones_7d: 5 }), song(2, { reproducciones_7d: 0 })]);
  assert.equal(r[0].id, 2);
});
test('04 favorece canciones sin emisión registrada', () => {
  const r = rank([song(1, { ultima_emision: '2026-12-06 10:30:00' }), song(2)]);
  assert.equal(r[0].id, 2);
});
test('05 excluye canciones emitidas en las últimas dos horas por defecto', () => {
  const r = rank([song(1, { ultima_emision: '2026-12-06 11:00:00' }), song(2)]);
  assert.deepEqual(r.map(x => x.id), [2]);
});
test('06 permite incluir canciones recientes cuando se desactiva la restricción', () => {
  const r = rank([song(1, { ultima_emision: '2026-12-06 11:00:00' })], { avoidRecent: false });
  assert.equal(r.length, 1);
});
test('07 aumenta la puntuación por pedidos recientes', () => {
  const r = rank([song(1), song(2, { pedidos_7d: 2 })]);
  assert.equal(r[0].id, 2);
});
test('08 penaliza artistas emitidos en los últimos 60 minutos', () => {
  const r = rank([song(1, { artista_id: 10 }), song(2, { artista_id: 20 })], { recentArtistIds: [10] });
  assert.equal(r[0].id, 2);
});
test('09 respeta el límite solicitado', () => {
  assert.equal(rank(Array.from({ length: 15 }, (_, i) => song(i + 1)), { limit: 5 }).length, 5);
});
test('10 devuelve lista vacía si no hay candidatas', () => {
  assert.deepEqual(rank([]), []);
});
test('11 devuelve lista vacía si todas las canciones recientes están excluidas', () => {
  assert.deepEqual(rank([song(1, { ultima_emision: '2026-12-06 11:30:00' })]), []);
});
test('12 limita la puntuación máxima a 100', () => {
  const r = rank([song(1, { en_lista_programa: 1, pedidos_7d: 20 })], { genre: 'Huayno' });
  assert.equal(r[0].puntuacion, 100);
});
test('13 limita la puntuación mínima a cero', () => {
  const r = rank([song(1, { artista_id: 7, reproducciones_7d: 20, ultima_emision: '2026-12-06 09:00:00' })], { genre: 'Cumbia', recentArtistIds: [7] });
  assert.ok(r[0].puntuacion >= 0);
});
test('14 compara géneros sin distinguir mayúsculas', () => {
  const r = rank([song(1, { genero: 'HUAYNO' }), song(2, { genero: 'Cumbia' })], { genre: 'huayno' });
  assert.equal(r[0].id, 1);
});
test('15 normaliza tildes en los géneros', () => {
  const r = rank([song(1, { genero: 'Música andina' }), song(2, { genero: 'Cumbia' })], { genre: 'Musica andina' });
  assert.equal(r[0].id, 1);
});
test('16 evita puntuaciones negativas con contadores inválidos', () => {
  const r = rank([song(1, { reproducciones_7d: -50, pedidos_7d: -4 })]);
  assert.ok(r[0].puntuacion >= 0);
});
test('17 explica coincidencia de género', () => {
  const r = rank([song(1)], { genre: 'Huayno' });
  assert.ok(r[0].razones.includes('Coincide con el género solicitado'));
});
test('18 explica coincidencia con lista del programa', () => {
  const r = rank([song(1, { en_lista_programa: 1 })]);
  assert.ok(r[0].razones.includes('Pertenece a la lista del contexto radial'));
});
test('19 interpreta fechas MySQL sin zona como UTC', () => {
  const r = rank([song(1, { ultima_emision: '2026-12-06 09:00:00' })]);
  assert.equal(r[0].horas_desde_emision, 3);
});
test('20 usa orden estable por título cuando la puntuación empata', () => {
  const r = rank([song(2, { titulo: 'Zeta' }), song(1, { titulo: 'Alfa' })]);
  assert.equal(r[0].titulo, 'Alfa');
});
