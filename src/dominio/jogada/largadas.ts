import type { Parte } from "../quadra/medidas";
import type { Desenho } from "./jogada";

/** Partidas de ataque. As das outras partes estão em `FORMACOES_DA_PARTE`. */
export const FORMACOES = ["3-1", "4-0", "2-2", "Escanteio", "Lateral"] as const;

/** Na defesa, bola parada é a do adversário. Na quadra inteira se começa saindo, roubando ou pressionando. */
export const FORMACOES_DA_PARTE = {
  ataque: FORMACOES,
  defesa: ["1-2-1", "2-2", "3-1", "Escanteio", "Lateral"],
  inteira: ["3-1", "4-0", "2-2", "Contra-ataque", "Pressão alta"],
} as const satisfies Record<Parte, readonly string[]>;
export type Formacao = (typeof FORMACOES_DA_PARTE)[Parte][number];

type Largada = Desenho["inicio"];

const DE_ATAQUE: Record<(typeof FORMACOES)[number], Largada> = {
  "3-1": { pecas: { F: [10, 17.5], D: [16.5, 13], E: [3.5, 13], P: [10, 5.5] }, bola: "F" },
  "4-0": { pecas: { F: [7.4, 15.4], D: [17, 12], E: [3, 12], P: [12.6, 15.4] }, bola: "F" },
  "2-2": { pecas: { F: [5.4, 16], D: [14.6, 16], E: [5.4, 7], P: [14.6, 7] }, bola: "F" },
  Escanteio: { pecas: { D: [19.4, 0.6], P: [9, 7], E: [5, 10], F: [12, 13] }, bola: "D" },
  Lateral: { pecas: { D: [19.7, 12], P: [11.5, 9.5], E: [13.4, 16.2], F: [7.6, 14.6] }, bola: "D" },
};

/** Quem defende começa com o adversário já no lugar: é ele que tem a bola. */
const DE_DEFESA: Record<(typeof FORMACOES_DA_PARTE)["defesa"][number], Largada> = {
  "1-2-1": {
    pecas: {
      ...{ F: [10, 34], D: [15.8, 31.4], E: [4.2, 31.4], P: [10, 27.4], G: [10, 38.8] },
      ...{ X1: [10, 24], X2: [18, 27.4], X3: [2, 27.4], X4: [10.6, 31.6] },
    },
    bola: "X1",
  },
  "2-2": {
    pecas: {
      ...{ F: [6.4, 33], D: [13.6, 33], E: [6.4, 27.6], P: [13.6, 27.6], G: [10, 38.8] },
      ...{ X1: [6.6, 23.4], X2: [14, 23.4], X3: [4, 30.6], X4: [16, 30.6] },
    },
    bola: "X1",
  },
  "3-1": {
    pecas: {
      ...{ F: [10, 34.4], D: [14.8, 33.6], E: [5.2, 33.6], P: [10, 28.6], G: [10, 38.8] },
      ...{ X1: [10, 24], X2: [17.4, 29], X3: [2.6, 29], X4: [12.2, 31.6] },
    },
    bola: "X1",
  },
  Escanteio: {
    pecas: {
      ...{ F: [10, 35.6], D: [14.2, 36.4], E: [7, 33.4], P: [13, 31.4], G: [10.6, 38.9] },
      ...{ X1: [19.2, 40], X2: [11, 33], X3: [5, 30], X4: [12, 27] },
    },
    bola: "X1",
  },
  Lateral: {
    pecas: {
      ...{ F: [10, 34.6], D: [15, 34.2], E: [7.4, 30.6], P: [13.6, 29], G: [10.4, 38.8] },
      ...{ X1: [19.2, 31], X2: [12.4, 32.2], X3: [6.4, 27.4], X4: [13.8, 25.2] },
    },
    bola: "X1",
  },
};

const DE_QUADRA_INTEIRA: Record<(typeof FORMACOES_DA_PARTE)["inteira"][number], Largada> = {
  "3-1": {
    pecas: {
      ...{ F: [10, 33.6], D: [17, 31.4], E: [3, 31.4], P: [10, 21], G: [10, 38.6] },
      ...{ GA: [10, 1], X1: [10, 29.6], X2: [14.6, 27.2], X3: [5.4, 27.2], X4: [10, 17.6] },
    },
    bola: "G",
  },
  "4-0": {
    pecas: {
      ...{ F: [7, 33.4], D: [17, 30.8], E: [3, 30.8], P: [13, 33.4], G: [10, 38.6] },
      ...{ GA: [10, 1], X1: [7.6, 28.6], X2: [16, 25.6], X3: [4, 25.6], X4: [12.4, 28.6] },
    },
    bola: "G",
  },
  "2-2": {
    pecas: {
      ...{ F: [5.4, 33], D: [14.6, 33], E: [5.4, 22], P: [14.6, 22], G: [10, 38.6] },
      ...{ GA: [10, 1], X1: [6.4, 28.4], X2: [13.6, 28.4], X3: [6.4, 18.4], X4: [13.6, 18.4] },
    },
    bola: "G",
  },
  // A bola acabou de ser roubada: dois adversários ficaram para trás.
  "Contra-ataque": {
    pecas: {
      ...{ F: [10, 30], D: [17, 27], E: [3, 27], P: [10, 22], G: [10, 38.6] },
      ...{ GA: [10, 1], X1: [13.4, 33.4], X2: [6.2, 33.8], X3: [7.4, 15], X4: [12.6, 15] },
    },
    bola: "F",
  },
  // A saída é deles: a equipe marca em cima, no campo adversário.
  "Pressão alta": {
    pecas: {
      ...{ F: [10, 22.4], D: [14.6, 12.8], E: [5.4, 12.8], P: [10, 10.4], G: [10, 36] },
      ...{ GA: [10, 1.4], X1: [10, 6.4], X2: [17, 8.6], X3: [3, 8.6], X4: [10, 19] },
    },
    bola: "GA",
  },
};

export const LARGADAS: Record<Parte, Partial<Record<Formacao, Largada>>> = {
  ataque: DE_ATAQUE,
  defesa: DE_DEFESA,
  inteira: DE_QUADRA_INTEIRA,
};
