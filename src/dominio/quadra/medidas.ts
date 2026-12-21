/** Ponto da quadra em metros: [largura, distância da linha do gol adversário]. */
export type Ponto = readonly [x: number, y: number];

/**
 * Medidas em metros. A largura (20) e as linhas seguem as Regras do Jogo da
 * FIFA. O app desenha a metade de ataque, que é onde as táticas acontecem.
 */
export const QUADRA = {
  largura: 20,
  meioCampo: 20,
  comprimento: 40,
  gol: { esquerda: 8.5, direita: 11.5 },
  raioDaArea: 6,
  penalti: 6,
  tiroLivreSemBarreira: 10,
  raioDoCirculoCentral: 3,
} as const;

export function distancia(a: Ponto, b: Ponto): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function misturar(a: Ponto, b: Ponto, t: number): Ponto {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
