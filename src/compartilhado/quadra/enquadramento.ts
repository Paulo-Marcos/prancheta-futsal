import { RECORTES, type Parte, type Ponto } from "@/dominio/quadra/medidas";

/** Janela sobre a quadra, em metros. */
export type Enquadramento = { x: number; y: number; largura: number; altura: number };

/** Cada parte com a borda, onde ficam o gol e quem cobra. */
export const ENQUADRAMENTOS: Record<Parte, Enquadramento> = {
  ataque: enquadrar("ataque"),
  defesa: enquadrar("defesa"),
  inteira: enquadrar("inteira"),
};

function enquadrar(parte: Parte): Enquadramento {
  const { vista, lados } = RECORTES[parte];
  const [topo, base] = vista;
  const [esquerda, direita] = lados;
  return {
    x: esquerda,
    y: topo,
    largura: centimetros(direita - esquerda),
    altura: centimetros(base - topo),
  };
}

/** Largura sobre altura de meia quadra na tela. */
export const PROPORCAO = proporcaoDe("ataque");

export function proporcaoDe(parte: Parte): number {
  const { largura, altura } = ENQUADRAMENTOS[parte];
  return largura / altura;
}

export function viewBoxDe({ x, y, largura, altura }: Enquadramento): string {
  return `${x} ${y} ${largura} ${altura}`;
}

/** Da tela para a quadra: onde, em metros, caiu um toque dado em pixels. */
export function pontoDoToque(
  toque: { x: number; y: number },
  larguraEmPixels: number,
  { x, y, largura }: Enquadramento = ENQUADRAMENTOS.ataque,
): Ponto {
  const metrosPorPixel = largura / larguraEmPixels;
  return [x + toque.x * metrosPorPixel, y + toque.y * metrosPorPixel];
}

/** Põe na quadra o que foi desenhado em volta da origem, no tamanho das peças dali. */
export function noPonto(ponto: Ponto, escala: number): string {
  return `translate(${ponto.join(" ")})${escala === 1 ? "" : ` scale(${escala})`}`;
}

/** Duas casas de metro são um centímetro: sobra para desenhar e enxuga o SVG. */
export function centimetros(valor: number): number {
  return Number(valor.toFixed(2));
}

export function caminhoSvg(pontos: readonly Ponto[]): string {
  return `M${pontos.map(([x, y]) => `${centimetros(x)} ${centimetros(y)}`).join("L")}`;
}
