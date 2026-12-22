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
  X1: [14.75, 0],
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
  ["a 35 cm do canto", [18.95, 0.95]],
] as const)("recusa escanteio com a bola %s", (_, D) => {
  expect(problemasDaCobranca(escanteio({ pecas: { D } }), "escanteio")).toEqual([
    "A bola do escanteio fica no arco do canto até sair.",
  ]);
});

it.each([
  ["além da linha", [19.7, 12.7]],
  ["dentro da quadra", [18.9, 12.7]],
  ["atrás da linha de fundo", [19.2, 0.2]],
  ["além do comprimento da quadra", [19.2, 41]],
] as const)("recusa lateral com a bola %s", (_, D) => {
  expect(problemasDaCobranca(lateral({ pecas: { D, X1: [13, 12] } }), "lateral")).toEqual([
    "A bola do lateral fica sobre a linha até sair.",
  ]);
});

describe("bola parada até sair", () => {
  const conduz = (...rota: [Ponto] | [Ponto, Ponto]): Passo => ({
    texto: "D leva a bola.",
    movimentos: { D: { ate: rota.at(-1)!, ...(rota.length === 2 && { via: rota[0] }) } },
    bola: "D",
  });
  const X1: Ponto = [10, 12];

  it("recusa conduzir pela linha antes de cobrar o lateral", () => {
    const desenho = lateral({ pecas: { X1 }, passos: [conduz([19.2, 10]), sai] });
    expect(problemasDaCobranca(desenho, "lateral")).toEqual([
      "A bola do lateral fica parada até sair.",
    ]);
  });

  it("recusa levar a bola e trazer de volta no mesmo passo", () => {
    const desenho = lateral({ pecas: { X1 }, passos: [conduz([19.2, 9], [19.2, 12.7]), sai] });
    expect(problemasDaCobranca(desenho, "lateral")).toEqual([
      "A bola do lateral fica parada até sair.",
    ]);
  });

  it("recusa mexer a bola dentro do arco antes do escanteio", () => {
    const desenho = escanteio({ pecas: { X1: [10, 5] }, passos: [conduz([19, 0.8]), sai] });
    expect(problemasDaCobranca(desenho, "escanteio")).toEqual([
      "A bola do escanteio fica parada até sair.",
    ]);
  });

  it("não conta movimento de 0 m do cobrador", () => {
    const noLugar = [conduz([19.2, 12.7]), sai];
    expect(problemasDaCobranca(lateral({ passos: noLugar }), "lateral")).toEqual([]);
  });
});

describe("cobrança que sai já no primeiro passo", () => {
  it.each<[string, Partial<Record<Peca, Ponto>>, string]>([
    ["a bola", { D: [18.8, 1.1] }, "A bola do escanteio fica no arco do canto até sair."],
    ["o marcador", { X1: [16, 1] }, "X1 fica a menos de 5 m do arco do escanteio."],
    ["quem espera", { E: [6, -0.2] }, "E espera a cobrança fora da quadra."],
  ])("confere %s na posição inicial", (_, pecas, problema) => {
    expect(problemasDaCobranca(escanteio({ pecas, passos: [sai] }), "escanteio")).toEqual([
      problema,
    ]);
  });
});

it("continua conferindo quando a bola ainda não saiu no último passo", () => {
  const invade: Passo = { ...bloqueia, movimentos: { X1: { ate: [17, 2] } } };
  expect(problemasDaCobranca(escanteio({ passos: [bloqueia, invade] }), "escanteio")).toEqual([
    "X1 fica a menos de 5 m do arco do escanteio.",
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

it.each<[string, Ponto]>([
  ["pela esquerda", [-0.2, 5]],
  ["pela direita", [20.2, 9]],
  ["pelo fundo", [6, -0.2]],
])("vê quem sai da quadra %s durante a espera e volta", (_, fora) => {
  const vai: Passo = { texto: "E sai.", movimentos: { E: { ate: fora } }, bola: "D" };
  const volta: Passo = { texto: "E volta.", movimentos: { E: { ate: [6, 3] } }, bola: "D" };
  expect(problemasDaCobranca(escanteio({ passos: [vai, volta, sai] }), "escanteio")).toEqual([
    "E espera a cobrança fora da quadra.",
  ]);
});

describe("bloqueio", () => {
  const arma: Passo = { ...bloqueia, movimentos: { P: { ate: [6, 6] } } };
  const insiste: Passo = { ...bloqueia, movimentos: { P: { ate: [6, 5] } } };
  const move: Passo = { ...insiste, bloqueio: undefined };
  const problemas = (...passos: Passo[]) => problemasDaCobranca(escanteio({ passos }), "escanteio");

  it("aceita quem corre até o lugar no passo em que arma o bloqueio", () => {
    expect(problemas(arma, sai)).toEqual([]);
    expect(problemas(move, arma, bloqueia, sai)).toEqual([]);
  });

  it("vê quem sai do lugar bem depois de armar", () => {
    const quieto: Passo = { ...bloqueia, bloqueio: undefined };
    expect(problemas(arma, quieto, move, sai)).toEqual(["P se move depois de armar o bloqueio."]);
  });

  it("solta quem bloqueia no passo em que a bola sai", () => {
    expect(problemas(arma, { ...sai, movimentos: { P: { ate: [8, 8] } } })).toEqual([]);
  });

  it("não conta movimento de 0 m", () => {
    expect(problemas(arma, arma, sai)).toEqual([]);
  });

  it.each([
    ["sem bloqueio marcado", move],
    ["com o bloqueio ainda marcado", insiste],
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

it.each<[string, Desenho["inicio"]["bola"]]>([
  ["solta", [19.9, 0.1]],
  ["com o adversário", "X1"],
])("recusa cobrança que começa com a bola %s", (_, bola) => {
  const { inicio, ...resto } = escanteio({ pecas: { X1: [19.1, 0.8], D: [14, 1] } });
  expect(problemasDaCobranca({ ...resto, inicio: { ...inicio, bola } }, "escanteio")).toEqual([
    "A cobrança começa com a bola em quem cobra.",
  ]);
});
