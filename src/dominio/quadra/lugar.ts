import { distancia, QUADRA, type Ponto } from "./medidas";

/** "1,6 m", como se fala: vírgula e no máximo uma casa. */
export function metros(valor: number): string {
  return `${Number(valor.toFixed(1)).toString().replace(".", ",")} m`;
}

/** Onde fica um ponto da metade de ataque, para quem não vê a quadra. */
export function descreverLugar([x, y]: Ponto): string {
  const { gol, raioDaArea } = QUADRA;
  const noGol: Ponto = [Math.min(Math.max(x, gol.esquerda), gol.direita), 0];
  const area = distancia([x, y], noGol) <= raioDaArea ? "Na área" : "Fora da área";
  return `${area}, ${ladoDoGol(x)}, a ${metros(y)} da linha de fundo`;
}

function ladoDoGol(x: number): string {
  const { esquerda, direita } = QUADRA.gol;
  if (x < esquerda) return `${metros(esquerda - x)} à esquerda do gol`;
  if (x > direita) return `${metros(x - direita)} à direita do gol`;
  return "de frente para o gol";
}
