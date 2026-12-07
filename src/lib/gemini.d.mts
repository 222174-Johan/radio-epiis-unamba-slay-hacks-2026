export class GeminiApiError extends Error {
  status: number;
  providerCode: string;
  constructor(message: string, status?: number, providerCode?: string);
}

export function recommendWithGemini(options: {
  apiKey: string;
  model?: string;
  solicitud: string;
  contexto: Record<string, unknown>;
  candidatos: Array<Record<string, unknown>>;
  limite?: number;
  fetchImpl?: typeof fetch;
}): Promise<{
  parsed: {
    resumen: string;
    introduccion: string;
    recomendaciones: Array<{ cancion_id: number; motivo: string; afinidad: number }>;
  };
  interactionId: string | null;
  usage: Record<string, number> | null;
  status: string;
}>;
