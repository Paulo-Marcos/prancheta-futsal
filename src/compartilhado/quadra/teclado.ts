import type { Ponto } from "@/dominio/quadra/medidas";

/** Meio metro por tecla: fino o bastante para acertar o lugar, e segurar a tecla corre. */
const PASSO = 0.5;
const SETAS: Record<string, Ponto> = {
  ArrowLeft: [-PASSO, 0],
  ArrowRight: [PASSO, 0],
  ArrowUp: [0, -PASSO],
  ArrowDown: [0, PASSO],
};

/** Para onde a seta do teclado leva um ponto, ou nulo se a tecla não é seta. */
export function andarPelaTecla([x, y]: Ponto, tecla: string): Ponto | null {
  const seta = SETAS[tecla];
  return seta ? [x + seta[0], y + seta[1]] : null;
}
