import { NOME_DA_POSICAO, POSICOES } from "../jogada/jogada";
import { maiuscula } from "../treino/dia";

/** Na equipe o goleiro também é gente; na quadra ele não é uma das posições de "Eu sou". */
export const POSICOES_NA_EQUIPE = [...POSICOES, "G"] as const;
export type PosicaoNaEquipe = (typeof POSICOES_NA_EQUIPE)[number];

export function nomearPosicao(posicao: PosicaoNaEquipe): string {
  return maiuscula(posicao === "G" ? "goleiro" : NOME_DA_POSICAO[posicao]);
}
