import type { Ponto } from "@/dominio/quadra/medidas";

/** Janela sobre a quadra, em metros. */
export type Enquadramento = { x: number; y: number; largura: number; altura: number };

/** Metade de ataque com a borda, onde ficam o gol e quem cobra. */
export const METADE_DE_ATAQUE: Enquadramento = { x: -1.2, y: -2, largura: 22.4, altura: 23.6 };

/** Largura sobre altura da quadra na tela. */
export const PROPORCAO = METADE_DE_ATAQUE.largura / METADE_DE_ATAQUE.altura;

export function viewBoxDe({ x, y, largura, altura }: Enquadramento): string {
  return `${x} ${y} ${largura} ${altura}`;
}

/** Da tela para a quadra: onde, em metros, caiu um toque dado em pixels. */
export function pontoDoToque(
  toque: { x: number; y: number },
  larguraEmPixels: number,
  { x, y, largura }: Enquadramento = METADE_DE_ATAQUE,
): Ponto {
  const metrosPorPixel = largura / larguraEmPixels;
  return [x + toque.x * metrosPorPixel, y + toque.y * metrosPorPixel];
}

/** Duas casas de metro são um centímetro: sobra para desenhar e enxuga o SVG. */
export function centimetros(valor: number): number {
  return Number(valor.toFixed(2));
}

export function caminhoSvg(pontos: readonly Ponto[]): string {
  return `M${pontos.map(([x, y]) => `${centimetros(x)} ${centimetros(y)}`).join("L")}`;
}
