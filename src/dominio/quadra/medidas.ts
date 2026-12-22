/** Ponto da quadra em metros: [largura, distância da linha do gol adversário]. */
export type Ponto = readonly [x: number, y: number];

/** Medidas em metros. A largura (20) e as linhas seguem as Regras do Jogo da FIFA. */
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

/** Em que parte da quadra a tática acontece. O ataque é sempre para cima. */
export const PARTES = ["ataque", "defesa", "inteira"] as const;
export type Parte = (typeof PARTES)[number];

type Recorte = {
  /** De que linha até que linha as peças podem ir. */
  linhas: readonly [number, number];
  /** De onde até onde se desenha: as linhas e um pouco do que há em volta. */
  vista: readonly [number, number];
  /** O mesmo, de um lado ao outro. */
  lados: readonly [number, number];
  /** Quanto a peça cresce em relação ao campo: na quadra inteira, cada metro ocupa menos tela. */
  escala: number;
};

export const RECORTES: Record<Parte, Recorte> = {
  ataque: { linhas: [0, QUADRA.meioCampo], vista: [-2, 21.6], lados: [-1.2, 21.2], escala: 1 },
  defesa: {
    linhas: [QUADRA.meioCampo, QUADRA.comprimento],
    vista: [18.4, 42],
    lados: [-1.2, 21.2],
    escala: 1,
  },
  // A borda é maior porque a peça também é: em cima da linha, ela aparece inteira.
  inteira: {
    linhas: [0, QUADRA.comprimento],
    vista: [-2.3, 42.3],
    lados: [-1.7, 21.7],
    escala: 1.5,
  },
};

export function distancia(a: Ponto, b: Ponto): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

export function misturar(a: Ponto, b: Ponto, t: number): Ponto {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** O ponto mais perto dentro das linhas, em centímetros: ninguém é arrastado para fora da quadra. */
export function dentroDaQuadra([x, y]: Ponto, parte: Parte = "ataque"): Ponto {
  const [de, ate] = RECORTES[parte].linhas;
  return [emCentimetros(entre(x, 0, QUADRA.largura)), emCentimetros(entre(y, de, ate))];
}

/** Fundo da rede até onde um chute pode parar. */
const FUNDO_DO_GOL = -0.7;

/** A bola ainda pode entrar no gol adversário, que fica depois da linha de fundo. */
export function prenderBolaNaQuadra([x, y]: Ponto, parte: Parte = "ataque"): Ponto {
  const { esquerda, direita } = QUADRA.gol;
  const [dentroX, dentroY] = dentroDaQuadra([x, y], parte);
  if (dentroY > 0 || y >= 0 || x < esquerda || x > direita) return [dentroX, dentroY];
  return [dentroX, emCentimetros(Math.max(y, FUNDO_DO_GOL))];
}

function entre(valor: number, piso: number, teto: number): number {
  return Math.min(Math.max(valor, piso), teto);
}

function emCentimetros(valor: number): number {
  return Math.round(valor * 100) / 100;
}
