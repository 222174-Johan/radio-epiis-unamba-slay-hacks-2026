export type Candidate = {
  id: number;
  titulo: string;
  artista_id: number;
  artista: string;
  genero: string;
  reproducciones_7d?: number;
  ultima_emision?: string | Date | null;
  pedidos_7d?: number;
  en_lista_programa?: number;
  [key: string]: unknown;
};
export function rankCandidates(candidates: Candidate[], options?: {
  now?: number;
  genre?: string;
  avoidRecent?: boolean;
  recentArtistIds?: number[];
  limit?: number;
}): Array<Candidate & { puntuacion: number; razones: string[]; horas_desde_emision: number | null }>;
