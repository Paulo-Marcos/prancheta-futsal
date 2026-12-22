import type { Ponto } from "../quadra/medidas";
import {
  abrirPasso,
  alcaDaCurva,
  alternarBloqueio,
  apagarPasso,
  contarPassosMudados,
  curvar,
  escreverTexto,
  moverPeca,
  passarBola,
  passoVazio,
  semPassosVazios,
} from "./edicao";
import type { Desenho } from "./jogada";
import { quadroApos } from "./quadro";
import { lerDesenho } from "./validarDesenho";

/** D conduz, passa para E e E corre com a bola. */
const desenho: Desenho = {
  versao: 1,
  inicio: { pecas: { D: [16, 14], E: [4, 14], P: [10, 6], X1: [10, 10] }, bola: "D" },
  passos: [
    { texto: "D conduz.", movimentos: { D: { ate: [12, 14] } }, bola: "D" },
    { texto: "D passa.", movimentos: { D: { via: [10, 18], ate: [8, 16] } }, bola: "E" },
    { texto: "E corre.", movimentos: { E: { ate: [6, 6] } }, bola: "E" },
  ],
};
const congelado = JSON.stringify(desenho);
afterEach(() => expect(JSON.stringify(desenho)).toBe(congelado));

const lugares = (d: Desenho, passo: number) => quadroApos(d, passo).pecas;

describe("mover uma peça", () => {
  it("na posição inicial, muda de onde ela parte", () => {
    const novo = moverPeca(desenho, 0, "P", [12, 5]);
    expect(novo.inicio.pecas.P).toEqual([12, 5]);
    expect(novo.passos).toBe(desenho.passos);
  });

  it("num passo, cria o movimento só daquele passo", () => {
    const novo = moverPeca(desenho, 1, "P", [12, 5]);
    expect(novo.passos[0]!.movimentos).toEqual({ D: { ate: [12, 14] }, P: { ate: [12, 5] } });
    expect(novo.passos.slice(1)).toEqual(desenho.passos.slice(1));
    expect(lugares(novo, 0).P).toEqual([10, 6]);
  });

  it("num passo antigo, não muda aonde os seguintes chegam", () => {
    const novo = moverPeca(desenho, 1, "D", [14, 10]);
    expect(lugares(novo, 1).D).toEqual([14, 10]);
    expect(lugares(novo, 2).D).toEqual([8, 16]);
    expect(novo.passos[1]).toEqual(desenho.passos[1]);
    expect(novo.passos[2]).toEqual(desenho.passos[2]);
    expect(() => lerDesenho(novo)).not.toThrow();
  });

  it.each<[Ponto, Ponto]>([
    [
      [-5, -5],
      [0, 0],
    ],
    [
      [30, 40],
      [20, 20],
    ],
  ])("prende em %j na linha", (fora, dentro) => {
    expect(lugares(moverPeca(desenho, 0, "P", fora), 0).P).toEqual(dentro);
    expect(lugares(moverPeca(desenho, 2, "P", fora), 2).P).toEqual(dentro);
  });

  it("de volta para onde estava, desfaz o movimento", () => {
    const novo = moverPeca(desenho, 1, "D", [15.9, 14.1]);
    expect(novo.passos[0]!.movimentos).toEqual({});
  });

  it("leva a curva junto, sem deformar a corrida", () => {
    const novo = moverPeca(desenho, 2, "D", [6, 14]);
    expect(novo.passos[1]!.movimentos.D).toEqual({ via: [9, 17], ate: [6, 14] });
  });

  it("ignora quem não está em quadra e quem não saiu do lugar", () => {
    expect(moverPeca(desenho, 1, "F", [1, 1])).toBe(desenho);
    expect(moverPeca(desenho, 1, "D", [12, 14])).toBe(desenho);
    expect(moverPeca(desenho, 1, "P", [10.1, 6.1])).toBe(desenho);
  });
});

describe("passar a bola", () => {
  const bolas = (d: Desenho) => [d.inicio.bola, ...d.passos.map((passo) => passo.bola)];

  it("num passo antigo, quem conduzia depois é o novo dono, até o próximo passe", () => {
    expect(bolas(passarBola(desenho, 1, "P"))).toEqual(["D", "P", "E", "E"]);
    expect(bolas(passarBola(desenho, 2, "P"))).toEqual(["D", "D", "P", "P"]);
  });

  it("na posição inicial, segue até o primeiro passe", () => {
    expect(bolas(passarBola(desenho, 0, "P"))).toEqual(["P", "P", "E", "E"]);
  });

  it("lança num ponto, que pode ser dentro do gol mas não fora da quadra", () => {
    expect(passarBola(desenho, 3, [9, -0.6]).passos[2]!.bola).toEqual([9, -0.6]);
    expect(passarBola(desenho, 3, [9, -1.8]).passos[2]!.bola).toEqual([9, -0.7]);
    expect(passarBola(desenho, 3, [2, -1.8]).passos[2]!.bola).toEqual([2, 0]);
    expect(passarBola(desenho, 3, [25, 30]).passos[2]!.bola).toEqual([20, 20]);
  });

  it("não muda nada quando a bola já está lá", () => {
    expect(passarBola(desenho, 1, "D")).toBe(desenho);
  });
});

describe("curvar a corrida", () => {
  it("oferece a alça ao lado da reta e, na curva, onde ela está", () => {
    expect(alcaDaCurva(desenho, 1, "D")).toEqual([14, 12.65]);
    expect(alcaDaCurva(desenho, 2, "D")).toEqual([10, 18]);
  });

  it("põe a alça para dentro quando a corrida é rente à linha", () => {
    const rente = moverPeca(moverPeca(desenho, 0, "P", [20, 10]), 1, "P", [20, 4]);
    expect(alcaDaCurva(rente, 1, "P")).toEqual([18.65, 7]);
  });

  it("não oferece alça a quem está parado nem na posição inicial", () => {
    expect(alcaDaCurva(desenho, 1, "P")).toBeNull();
    expect(alcaDaCurva(desenho, 0, "D")).toBeNull();
  });

  it("entorta por onde a alça foi solta e volta a ser reta perto da linha", () => {
    const curva = curvar(desenho, 1, "D", [14, 10]);
    expect(curva.passos[0]!.movimentos.D).toEqual({ via: [14, 10], ate: [12, 14] });
    expect(curvar(curva, 1, "D", [14, 13.8]).passos[0]).toEqual(desenho.passos[0]);
  });

  it("prende a alça na quadra e não inventa corrida para quem está parado", () => {
    expect(curvar(desenho, 1, "D", [14, 90]).passos[0]!.movimentos.D!.via).toEqual([14, 20]);
    expect(curvar(desenho, 1, "P", [14, 10])).toBe(desenho);
  });
});

it("liga, troca e desliga o bloqueio do passo", () => {
  const comE = alternarBloqueio(desenho, 1, "E");
  expect(comE.passos[0]!.bloqueio).toBe("E");
  const comP = alternarBloqueio(comE, 1, "P");
  expect(comP.passos[0]!.bloqueio).toBe("P");
  expect(alternarBloqueio(comP, 1, "P")).toEqual(desenho);
});

it("escreve o que acontece só no passo pedido", () => {
  const novo = escreverTexto(desenho, 2, "Olha o fundo.");
  expect(novo.passos.map((passo) => passo.texto)).toEqual([
    "D conduz.",
    "Olha o fundo.",
    "E corre.",
  ]);
});

describe("passo vazio", () => {
  const comVazio = abrirPasso(desenho);

  it("nasce com a bola de quem estava com ela, sem ninguém andando", () => {
    expect(comVazio.passos[3]).toEqual({ texto: "", movimentos: {}, bola: "E" });
    expect(passoVazio(comVazio, 4)).toBe(true);
    expect([1, 2, 3].map((n) => passoVazio(comVazio, n))).toEqual([false, false, false]);
    expect(passoVazio(comVazio, 0)).toBe(false);
  });

  it("deixa de ser vazio quando alguém anda ou a bola sai, não quando se escreve", () => {
    expect(passoVazio(escreverTexto(comVazio, 4, "Nada."), 4)).toBe(true);
    expect(passoVazio(alternarBloqueio(comVazio, 4, "P"), 4)).toBe(true);
    expect(passoVazio(moverPeca(comVazio, 4, "P", [1, 1]), 4)).toBe(false);
    expect(passoVazio(passarBola(comVazio, 4, [9, 0]), 4)).toBe(false);
  });

  it("não vai para a gravação", () => {
    expect(semPassosVazios(comVazio)).toEqual(desenho);
    expect(semPassosVazios(desenho)).toBe(desenho);
  });

  it("reconhece bola solta que foi e voltou da gravação", () => {
    const solta = abrirPasso(passarBola(desenho, 3, [9, 0]));
    expect(passoVazio(JSON.parse(JSON.stringify(solta)), 4)).toBe(true);
  });

  it("para em trinta passos", () => {
    let longo = desenho;
    for (let i = 0; i < 40; i++) longo = abrirPasso(longo);
    expect(longo.passos).toHaveLength(30);
  });
});

it("apaga um passo e os outros continuam chegando aonde chegavam", () => {
  const novo = apagarPasso(desenho, 1);
  expect(novo.passos).toEqual(desenho.passos.slice(1));
  expect(lugares(novo, 2)).toEqual(lugares(desenho, 3));
});

it("conta os passos que mudaram", () => {
  expect(contarPassosMudados(desenho, desenho)).toBe(0);
  expect(contarPassosMudados(desenho, moverPeca(desenho, 2, "P", [1, 1]))).toBe(1);
  expect(contarPassosMudados(desenho, abrirPasso(escreverTexto(desenho, 1, "")))).toBe(2);
});
