import { ehPosicao, NOME_DA_POSICAO, type Peca } from "@/dominio/jogada/jogada";

export function nomeDaPeca(peca: Peca): string {
  if (ehPosicao(peca)) return comMaiuscula(NOME_DA_POSICAO[peca]);
  if (peca === "G") return "Nosso goleiro";
  if (peca === "GA") return "Goleiro adversário";
  return `Marcador ${peca.slice(1)}`;
}

function comMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
