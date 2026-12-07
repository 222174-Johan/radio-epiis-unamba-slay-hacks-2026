import test from 'node:test';
import assert from 'node:assert/strict';
import { recommendWithGemini, GeminiApiError } from '../src/lib/gemini.mjs';

const sample = {
  resumen: 'Seleccion variada para el programa.',
  introduccion: 'Seguimos con musica andina en Radio EPIIS.',
  recomendaciones: [{ cancion_id: 17, motivo: 'Coincide con el genero solicitado.', afinidad: 91 }],
};

function response(data, ok = true, status = 200) {
  return { ok, status, json: async () => data };
}

test('Gemini usa el modelo configurado y solicita salida JSON sin almacenar la interaccion', async () => {
  let captured;
  const result = await recommendWithGemini({
    apiKey: 'test-key',
    model: 'gemini-3.5-flash-lite',
    solicitud: 'Seleccion de huaynos para la tarde',
    contexto: { programa: 'Tarde' },
    candidatos: [{ id: 17, titulo: 'Tema de prueba' }],
    fetchImpl: async (_url, options) => {
      captured = options;
      return response({ id: 'test-1', model: 'gemini-3.5-flash-lite', status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(sample) }] }] });
    },
  });
  const body = JSON.parse(captured.body);
  assert.equal(body.model, 'gemini-3.5-flash-lite');
  assert.equal(body.store, false);
  assert.equal(body.response_format.mime_type, 'application/json');
  assert.equal(captured.headers['x-goog-api-key'], 'test-key');
  assert.equal(result.parsed.recomendaciones[0].cancion_id, 17);
  assert.equal(result.interactionId, 'test-1');
});

test('Gemini rechaza llamadas sin API key', async () => {
  await assert.rejects(
    recommendWithGemini({ apiKey: '', solicitud: 'Seleccion', contexto: {}, candidatos: [{ id: 1 }] }),
    (err) => err instanceof GeminiApiError && err.providerCode === 'MISSING_API_KEY',
  );
});

test('Gemini transforma respuestas HTTP de error en error controlado', async () => {
  await assert.rejects(
    recommendWithGemini({
      apiKey: 'test-key', solicitud: 'Seleccion', contexto: {}, candidatos: [{ id: 1 }],
      fetchImpl: async () => response({ error: { message: 'Quota exceeded', status: 'RESOURCE_EXHAUSTED' } }, false, 429),
    }),
    (err) => err instanceof GeminiApiError && err.status === 429,
  );
});

test('Gemini rechaza JSON malformado', async () => {
  await assert.rejects(
    recommendWithGemini({
      apiKey: 'test-key', solicitud: 'Seleccion', contexto: {}, candidatos: [{ id: 1 }],
      fetchImpl: async () => response({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: '{mal json' }] }] }),
    }),
    (err) => err instanceof GeminiApiError && err.providerCode === 'INVALID_JSON',
  );
});
