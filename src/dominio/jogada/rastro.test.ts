import { distancia, type Ponto } from "../quadra/medidas";
import type { Desenho } from "./jogada";
import { barraDoBloqueio, rastrosDoPasso } from "./rastro";

const desenho: Desenho = {
  versao: 1,
  inicio: {
    pecas: { D: [16, 14], E: [4, 14], P: [10, 6], X1: [10, 10], X2: [2, 6] },
    bola: "D",
  },
  passos: [
    {
      texto: "D conduz e X1 acompanha.",
      movimentos: { D: { ate: [10, 14] }, X1: { ate: [10, 12] }, E: { ate: [4, 10] } },
      bola: "D",
      bloqueio: "P",
    },
    { texto: "D passa para E.", movimentos: {}, bola: "E" },
    { texto: "E finaliza.", movimentos: {}, bola: [9, -0.7] },
  ],
};

const fim = (pontos: Ponto[]) => pontos.at(-1)!;

describe("rastros do passo", () => {
  it("faz a seta do passe parar na borda de quem recebe, não na bola", () => {
    const [passe] = rastrosDoPasso(desenho, 2, null);
    expect(passe).toMatchObject({ tipo: "passe", dono: "nossa" });
    expect(distancia(fim(passe!.pontos), [4, 10])).toBeCloseTo(1.25);
  });

  it("dá mais espaço quando quem recebe é a peça escolhida, que tem anel", () => {
    const [passe] = rastrosDoPasso(desenho, 2, "E");
    expect(distancia(fim(passe!.pontos), [4, 10])).toBeCloseTo(1.4);
  });

  it("para o chute um pouco antes da bola", () => {
    const [chute] = rastrosDoPasso(desenho, 3, null);
    expect(chute!.tipo).toBe("chute");
    expect(distancia(fim(chute!.pontos), [9, -0.7])).toBeCloseTo(0.8);
  });

  it("para a corrida na borda da peça e guarda de onde ela saiu", () => {
    const corridaDeE = rastrosDoPasso(desenho, 1, "E").find((r) => r.peca === "E")!;
    expect(corridaDeE).toMatchObject({ dono: "voce", origem: [4, 14] });
    expect(corridaDeE.pontos[0]![1]).toBeCloseTo(14 - 0.95);
    expect(fim(corridaDeE.pontos)[1]).toBeCloseTo(10 + 1.35);
  });

  it("desenha adversário embaixo, equipe no meio e você por cima", () => {
    expect(rastrosDoPasso(desenho, 1, "E").map((r) => r.dono)).toEqual([
      "adversario",
      "nossa",
      "voce",
    ]);
  });

  it("mantém a posição anterior mesmo quando a corrida é curta demais para a seta", () => {
    const curto = rastrosDoPasso(desenho, 1, null).find((r) => r.peca === "X1")!;
    expect(curto.origem).toEqual([10, 10]);
    const [minimo] = rastrosDoPasso(
      { ...desenho, passos: [{ texto: "", movimentos: { E: { ate: [4, 13] } }, bola: "D" }] },
      1,
      null,
    );
    expect(minimo).toMatchObject({ origem: [4, 14], pontos: [] });
  });

  it("não tem rastro na posição inicial", () => {
    expect(rastrosDoPasso(desenho, 0, "E")).toEqual([]);
  });
});

describe("barra do bloqueio", () => {
  it("fica com quem bloqueia, virada para o marcador mais perto", () => {
    const barra = barraDoBloqueio(desenho, 1)!;
    expect(barra).toMatchObject({ quem: "P", centro: [10, 6] });
    expect(barra.angulo).toBeCloseTo(90);
  });

  it("some nos passos sem bloqueio", () => {
    expect(barraDoBloqueio(desenho, 0)).toBeNull();
    expect(barraDoBloqueio(desenho, 2)).toBeNull();
  });
});
