import { QUADRA } from "../quadra/medidas";
import type { Bola } from "./jogada";

/** Em metros, à frente e aos lados do gol: até aqui a bola foi para o goleiro ou raspou a trave. */
const FOLGA_DO_GOL = 2;

/** Bola largada perto do gol é chute; solta em qualquer outro lugar é passe no espaço. */
export function ehChute(bola: Bola): boolean {
  if (typeof bola === "string") return false;
  const [x, y] = bola;
  const { esquerda, direita } = QUADRA.gol;
  return y <= FOLGA_DO_GOL && x >= esquerda - FOLGA_DO_GOL && x <= direita + FOLGA_DO_GOL;
}
