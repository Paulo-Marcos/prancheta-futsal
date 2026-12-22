import { ehPosicao, NOME_DA_POSICAO, type Peca } from "@/dominio/jogada/jogada";
import type { Parte } from "@/dominio/quadra/medidas";

export function nomeDaPeca(peca: Peca, parte: Parte = "ataque"): string {
  if (ehPosicao(peca)) return comMaiuscula(NOME_DA_POSICAO[peca]);
  if (peca === "G") return "Nosso goleiro";
  if (peca === "GA") return "Goleiro adversário";
  return `${parte === "ataque" ? "Marcador" : "Adversário"} ${peca.slice(1)}`;
}

/** Só marca quem não tem a bola: fora do ataque, ela pode ser deles. */
export function nomeDosAdversarios(parte: Parte): string {
  return parte === "ataque" ? "marcadores" : "adversários";
}

export function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
