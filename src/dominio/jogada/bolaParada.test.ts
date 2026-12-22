import { problemasDaCobranca } from "./bolaParada";
import type { Desenho, Passo, Peca } from "./jogada";
import type { Ponto } from "../quadra/medidas";

type Mudanca = { pecas?: Partial<Record<Peca, Ponto>>; passos?: Passo[] };

const sai: Passo = { texto: "D cobra.", movimentos: { X1: { ate: [18, 4] } }, bola: "E" };
const bloqueia: Passo = { texto: "P bloqueia.", movimentos: {}, bola: "D", bloqueio: "P" };

const PECAS: Partial<Record<Peca, Ponto>> = {
  D: [19.1, 0.8],
  E: [6, 3],
  P: [6, 7],
  X1: [14.7, 0],
  GA: [11, 0],
};

/** A bola fica a [+0,8, -0,7] de D: em [19,9, 0,1], dentro do arco. */
function escanteio({ pecas, passos = [bloqueia, sai] }: Mudanca = {}): Desenho {
  return { versao: 1, inicio: { pecas: { ...PECAS, ...pecas }, bola: "D" }, passos };
}

/** Aqui a bola fica em [20, 12], sobre a linha. */
const lateral = (mudanca: Mudanca = {}) =>
  escanteio({ ...mudanca, pecas: { D: [19.2, 12.7], X1: [15, 12], ...mudanca.pecas } });

it("aceita a cobrança com a bola no lugar e os marcadores no limite da distância", () => {
  expect(problemasDaCobranca(escanteio(), "escanteio")).toEqual([]);
  expect(problemasDaCobranca(lateral(), "lateral")).toEqual([]);
});

it("aceita a cobrança dos dois lados da quadra", () => {
  const pecas = { D: [-0.7, 0.8], X1: [5.3, 0] } as const;
  expect(problemasDaCobranca(escanteio({ pecas }), "escanteio")).toEqual([]);
  const daEsquerda = { D: [-0.8, 12.7], X1: [5, 12] } as const;
  expect(problemasDaCobranca(lateral({ pecas: daEsquerda }), "lateral")).toEqual([]);
});

it.each([
  ["fora da quadra", [19.4, 0.6]],
  ["dentro da quadra, longe do arco", [18.8, 1.1]],
] as const)("recusa escanteio com a bola %s", (_, D) => {
  expect(problemasDaCobranca(escanteio({ pecas: { D } }), "escanteio")).toEqual([
    "A bola do escanteio fica no arco do canto até sair.",
  ]);
});

it.each([
  ["além da linha", [19.7, 12.7]],
  ["dentro da quadra", [18.9, 12.7]],
] as const)("recusa lateral com a bola %s", (_, D) => {
  expect(problemasDaCobranca(lateral({ pecas: { D, X1: [13, 12] } }), "lateral")).toEqual([
    "A bola do lateral fica sobre a linha até sair.",
  ]);
});

it("conta os 5 m do escanteio a partir do arco, não do canto", () => {
  expect(problemasDaCobranca(escanteio({ pecas: { X1: [14.8, 0] } }), "escanteio")).toEqual([
    "X1 fica a menos de 5 m do arco do escanteio.",
  ]);
});

it("conta os 5 m do lateral a partir da bola", () => {
  expect(problemasDaCobranca(lateral({ pecas: { X1: [15.5, 12] } }), "lateral")).toEqual([
    "X1 fica a menos de 5 m da bola do lateral.",
  ]);
});

it("vê o marcador que invade a distância no meio da corrida e sai antes do fim", () => {
  const invade: Passo = {
    texto: "X1 passa perto da bola.",
    movimentos: { X1: { via: [22, 6], ate: [14, 8] } },
    bola: "D",
  };
  expect(problemasDaCobranca(escanteio({ passos: [invade, sai] }), "escanteio")).toEqual([
    "X1 fica a menos de 5 m do arco do escanteio.",
  ]);
});

it("só deixa o cobrador pisar fora da quadra", () => {
  const pecas = { D: [-0.7, 0.8], X1: [6, 3], E: [-0.2, 5], GA: [10, -0.3] } as const;
  expect(problemasDaCobranca(escanteio({ pecas }), "escanteio")).toEqual([
    "E espera a cobrança fora da quadra.",
    "GA espera a cobrança fora da quadra.",
  ]);
});

describe("bloqueio", () => {
  const arma: Passo = { ...bloqueia, movimentos: { P: { ate: [6, 6] } } };
  const move: Passo = { ...arma, bloqueio: undefined };
  const problemas = (...passos: Passo[]) => problemasDaCobranca(escanteio({ passos }), "escanteio");

  it("aceita quem corre até o lugar no passo em que arma o bloqueio", () => {
    expect(problemas(arma, sai)).toEqual([]);
    expect(problemas(move, arma, bloqueia, sai)).toEqual([]);
  });

  it.each([
    ["sem bloqueio marcado", move],
    ["com o bloqueio ainda marcado", arma],
  ])("recusa quem se move no passo seguinte, %s", (_, seguinte) => {
    expect(problemas(arma, seguinte, sai)).toEqual(["P se move depois de armar o bloqueio."]);
    expect(problemas(arma, bloqueia, seguinte, sai)).toEqual([
      "P se move depois de armar o bloqueio.",
    ]);
  });
});

it("depois que a bola sai, ninguém mais guarda distância nem lugar", () => {
  const solto: Passo = {
    texto: "Segue o jogo.",
    movimentos: { X1: { ate: [19, 2] }, P: { ate: [8, 8] } },
    bola: "E",
  };
  expect(problemasDaCobranca(escanteio({ passos: [bloqueia, sai, solto] }), "escanteio")).toEqual(
    [],
  );
});

it("precisa de um cobrador nosso com a bola", () => {
  const semCobrador: Desenho = {
    ...escanteio(),
    inicio: { pecas: { D: [19, 1] }, bola: [19.9, 0.1] },
  };
  expect(problemasDaCobranca(semCobrador, "escanteio")).toEqual([
    "A cobrança começa com a bola em quem cobra.",
  ]);
});
