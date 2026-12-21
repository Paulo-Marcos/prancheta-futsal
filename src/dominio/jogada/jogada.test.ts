import type { Desenho } from "./jogada";
import { derivarAte, desfazerPasso, gravarPasso } from "./edicao";
import { pontoDaBola, quadroApos, quadroDurante, suavizar } from "./quadro";
import {
  animacaoDoPasso,
  aparar,
  comprimento,
  direcaoFinal,
  ondular,
  trajetoriasDoPasso,
} from "./trajetoria";
import { conferirToque } from "./treinarPosicao";
import { lerDesenho, problemasDoDesenho } from "./validarDesenho";

const desenho: Desenho = {
  versao: 1,
  inicio: { pecas: { D: [16, 14], E: [4, 14], X1: [10, 10] }, bola: "D" },
  passos: [
    { texto: "D conduz.", movimentos: { D: { ate: [10, 14] } }, bola: "D" },
    {
      texto: "D passa para E, que corre por fora.",
      movimentos: { E: { via: [2, 8], ate: [6, 4] } },
      bola: "E",
    },
    { texto: "E finaliza.", movimentos: {}, bola: [9, -0.7] },
  ],
};

describe("quadro da jogada", () => {
  it("mostra a formação inicial antes do primeiro passo", () => {
    expect(quadroApos(desenho, 0)).toEqual({ pecas: desenho.inicio.pecas, bola: "D" });
  });

  it("acumula os passos e mantém no lugar quem não se moveu", () => {
    const { pecas, bola } = quadroApos(desenho, 2);
    expect(pecas).toEqual({ D: [10, 14], E: [6, 4], X1: [10, 10] });
    expect(bola).toBe("E");
  });

  it("leva a bola junto de quem conduz", () => {
    const meio = quadroDurante(desenho, 1, 0.5);
    expect(meio.pecas.D).toEqual([13, 14]);
    expect(meio.bola).toEqual(pontoDaBola({ pecas: { D: [13, 14] }, bola: "D" }));
  });

  it("faz a corrida passar pela curva, não pela reta", () => {
    expect(quadroDurante(desenho, 2, 0.5).pecas.E).toEqual([3.5, 8.5]);
  });

  it("começa e termina cada passo exatamente nos quadros vizinhos", () => {
    for (const numero of [1, 2, 3]) {
      expect(quadroDurante(desenho, numero, 0).pecas).toEqual(
        quadroApos(desenho, numero - 1).pecas,
      );
      expect(quadroDurante(desenho, numero, 1).pecas).toEqual(quadroApos(desenho, numero).pecas);
    }
    expect([suavizar(0), suavizar(0.5), suavizar(1)]).toEqual([0, 0.5, 1]);
  });

  it("acusa bola com peça fora de quadra", () => {
    expect(() => pontoDaBola({ pecas: {}, bola: "P" })).toThrow("não está em quadra");
  });
});

describe("trajetórias", () => {
  const tipos = (n: number) => trajetoriasDoPasso(desenho, n).map((t) => `${t.peca}:${t.tipo}`);

  it("distingue condução, corrida, passe e chute", () => {
    expect(tipos(1)).toEqual(["D:conducao"]);
    expect(tipos(2)).toEqual(["E:corrida", "bola:passe"]);
    expect(tipos(3)).toEqual(["bola:chute"]);
  });

  it("não tem rastro antes do primeiro passo nem depois do último", () => {
    expect(tipos(0)).toEqual([]);
    expect(tipos(4)).toEqual([]);
  });

  it("apara a seta na borda das peças", () => {
    const aparada = aparar(
      [
        [0, 0],
        [10, 0],
      ],
      1,
      2,
    );
    expect(aparada[0]).toEqual([1, 0]);
    expect(aparada.at(-1)).toEqual([8, 0]);
  });

  it("some com a seta quando não sobra espaço entre as peças", () => {
    expect(
      aparar(
        [
          [0, 0],
          [2, 0],
        ],
        1,
        1,
      ),
    ).toEqual([]);
  });

  it("ondula sem tirar as pontas do lugar", () => {
    const onda = ondular(
      [
        [0, 0],
        [10, 0],
      ],
      0.3,
      1,
    );
    expect(onda[0]).toEqual([0, 0]);
    expect(onda.at(-1)).toEqual([10, 0]);
    expect(Math.max(...onda.map((p) => p[1]))).toBeCloseTo(0.3, 1);
    expect(comprimento(onda)).toBeGreaterThan(10);
  });

  it("aponta a seta na direção da chegada", () => {
    const [dx, dy] = direcaoFinal([
      [0, 0],
      [5, 0],
      [5, 5],
    ]);
    expect(dx).toBeCloseTo(0);
    expect(dy).toBeCloseTo(1);
  });

  it("entrega a animação com início e fim nos lugares certos", () => {
    const { instantes, x, y } = animacaoDoPasso(desenho, 2, "E");
    expect([x[0], y[0], x.at(-1), y.at(-1)]).toEqual([4, 14, 6, 4]);
    expect(instantes.length).toBe(x.length);
  });
});

describe("treinar posição", () => {
  it("acerta a até dois metros do combinado", () => {
    expect(conferirToque(desenho, 0, "D", [11.5, 14])).toMatchObject({
      acertou: true,
      ficaParado: false,
      distanciaEmMetros: 1.5,
    });
  });

  it("erra além da tolerância", () => {
    expect(conferirToque(desenho, 0, "D", [14, 14]).acertou).toBe(false);
  });

  it("aceita ficar parado como resposta", () => {
    expect(conferirToque(desenho, 0, "E", [4, 14])).toMatchObject({
      acertou: true,
      ficaParado: true,
    });
  });

  it("recusa posição que não participa", () => {
    expect(() => conferirToque(desenho, 0, "P", [1, 1])).toThrow("não está nesta jogada");
  });
});

describe("edição", () => {
  const fim = quadroApos(desenho, 3);

  it("grava só quem se mexeu e não altera o desenho original", () => {
    const novo = gravarPasso(
      desenho,
      { pecas: { ...fim.pecas, D: [8, 8] }, bola: "D" },
      "D aparece.",
    );
    expect(novo.passos.at(-1)).toEqual({
      texto: "D aparece.",
      movimentos: { D: { ate: [8, 8] } },
      bola: "D",
    });
    expect(desenho.passos).toHaveLength(3);
  });

  it("recusa passo em que nada mudou", () => {
    expect(() => gravarPasso(desenho, fim, "")).toThrow("Mova uma peça");
  });

  it("desfazer devolve a jogada de antes", () => {
    const novo = gravarPasso(desenho, { ...fim, bola: "D" }, "");
    expect(desfazerPasso(novo)).toEqual(desenho);
  });

  it("deriva a variante até o passo em que a defesa reage", () => {
    expect(derivarAte(desenho, 1).passos).toEqual(desenho.passos.slice(0, 1));
  });
});

describe("validação do desenho", () => {
  it("aceita um desenho que foi e voltou do banco", () => {
    expect(lerDesenho(JSON.parse(JSON.stringify(desenho)))).toEqual(desenho);
  });

  it.each([
    ["sem objeto", null, "não é um objeto"],
    ["versão futura", { ...desenho, versao: 99 }, "Versão de desenho desconhecida"],
    ["sem passos", { ...desenho, passos: undefined }, "início e passos"],
    [
      "peça fora da quadra",
      { ...desenho, inicio: { pecas: { D: [90, 1] }, bola: "D" }, passos: [] },
      "D começa fora da quadra",
    ],
    [
      "coordenada que não é número",
      { ...desenho, inicio: { pecas: { D: ["1", null] }, bola: "D" }, passos: [] },
      "D começa fora da quadra",
    ],
    [
      "bola com quem não joga",
      { ...desenho, inicio: { ...desenho.inicio, bola: "P" }, passos: [] },
      "bola começa sem dono",
    ],
    [
      "movimento de quem não joga",
      { ...desenho, passos: [{ texto: "", movimentos: { P: { ate: [1, 1] } }, bola: "D" }] },
      "P se move sem estar em quadra",
    ],
    [
      "bloqueio de adversário",
      { ...desenho, passos: [{ texto: "", movimentos: {}, bola: "D", bloqueio: "X1" }] },
      "bloqueio é de quem não está",
    ],
  ])("recusa %s", (_caso, valor, mensagem) => {
    expect(problemasDoDesenho(valor).join(" ")).toContain(mensagem);
    expect(() => lerDesenho(valor)).toThrow();
  });

  it("limita o número de passos", () => {
    const passo = { texto: "", movimentos: {}, bola: "D" };
    const longo = { ...desenho, passos: Array(31).fill(passo) };
    expect(problemasDoDesenho(longo).join(" ")).toContain("passa de 30 passos");
  });
});
