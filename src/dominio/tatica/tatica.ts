import type { Variante } from "../jogada/jogada";
import type { Ponto } from "../quadra/medidas";
import { chaveDoTipo, semAcento } from "./tipos";
import type { Video } from "./videos";

export const SISTEMAS = ["3-1", "4-0", "2-2"] as const;

export type Tatica = {
  id: string;
  /** Id da tática que chegou por link e virou esta. É por ele que se reconhece uma versão nova dela. */
  origem?: string;
  nome: string;
  /** Um dos de referência ou um que a pessoa criou. */
  tipo: string;
  /** Formação de onde a tática sai, como "3-1". Bola parada não tem. */
  sistema?: string;
  /** Orientação para a equipe, nas palavras de quem criou. */
  texto?: string;
  /** Links que se abrem fora do app, na ordem em que a pessoa os pôs. Sem o campo, nenhum. */
  videos?: readonly Video[];
  /** Recorte que conta a tática na miniatura: o passo e o canto de cima do quadro, em metros. */
  capa: { passo: number; canto: Ponto };
  /** A primeira é a principal. Toda tática tem pelo menos uma. */
  variantes: readonly [Variante, ...Variante[]];
};

export type Filtro = { busca: string; tipo: string | null };

export function filtrarTaticas(taticas: readonly Tatica[], { busca, tipo }: Filtro): Tatica[] {
  const termo = semAcento(busca.trim());
  return taticas.filter(
    (tatica) =>
      (!tipo || chaveDoTipo(tatica.tipo) === chaveDoTipo(tipo)) &&
      semAcento(tatica.nome).includes(termo),
  );
}
