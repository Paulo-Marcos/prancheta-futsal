import type { Variante } from "../jogada/jogada";
import type { Ponto } from "../quadra/medidas";

export const TIPOS_DE_TATICA = [
  "Bola parada",
  "Rotação",
  "Movimento",
  "Saída de pressão",
  "Defesa",
  "Goleiro-linha",
] as const;
export type TipoDeTatica = (typeof TIPOS_DE_TATICA)[number];

export const SISTEMAS = ["3-1", "4-0", "2-2"] as const;

export type Tatica = {
  id: string;
  nome: string;
  tipo: TipoDeTatica;
  /** Formação de onde a tática sai, como "3-1". Bola parada não tem. */
  sistema?: string;
  /** Orientação para a equipe, nas palavras de quem criou. */
  texto?: string;
  /** Recorte que conta a tática na miniatura: o passo e o canto de cima do quadro, em metros. */
  capa: { passo: number; canto: Ponto };
  /** A primeira é a principal. Toda tática tem pelo menos uma. */
  variantes: readonly [Variante, ...Variante[]];
};

export type Filtro = { busca: string; tipo: TipoDeTatica | null };

export function filtrarTaticas(taticas: readonly Tatica[], { busca, tipo }: Filtro): Tatica[] {
  const termo = semAcento(busca.trim());
  return taticas.filter(
    (tatica) => (!tipo || tatica.tipo === tipo) && semAcento(tatica.nome).includes(termo),
  );
}

/** Quem busca no celular raramente digita acento. */
function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
