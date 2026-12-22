import { dentroDaQuadra, distancia, prenderBolaNaQuadra, RECORTES } from "../quadra/medidas";
import { escreverLink, lerLink } from "../link/link";
import { escolherCapa, janelaDaCapa, temCapaValida } from "../tatica/capa";
import { criarTatica } from "../tatica/criar";
import { lerTatica } from "../tatica/lerTatica";
import type { Tatica } from "../tatica/tatica";
import { descreverAcao } from "./acaoDaPosicao";
import { abrirPasso, alcaDaCurva, moverPeca, passarBola } from "./edicao";
import {
  alternarGoleiro,
  alternarMarcadores,
  comecarDesenho,
  desenharFormacao,
  FORMACOES_DA_PARTE,
  temMarcadores,
  type Formacao,
} from "./formacoes";
import { parteDe, PECAS, type Desenho, type Passo, type Peca } from "./jogada";
import { pontoDaBola, quadroApos } from "./quadro";
import { rastrosDoPasso } from "./rastro";
import { conferirToque } from "./treinarPosicao";
import { lerDesenho } from "./validarDesenho";

const LARGADAS = (["defesa", "inteira"] as const).flatMap((parte) =>
  FORMACOES_DA_PARTE[parte].map((formacao) => [parte, formacao] as const),
);

const menorDistancia = ({ inicio }: Desenho) => {
  const lugares = Object.values(inicio.pecas);
  return Math.min(
    ...lugares.flatMap((a, i) => lugares.slice(i + 1).map((outro) => distancia(a, outro))),
  );
};

describe("parte da quadra", () => {
  it("sem dizer nada é o ataque, e o desenho de ataque continua sem dizer", () => {
    const desenho = comecarDesenho("3-1");
    expect(desenho).not.toHaveProperty("parte");
    expect(parteDe(desenho)).toBe("ataque");
    expect(parteDe(comecarDesenho("1-2-1", "defesa"))).toBe("defesa");
  });

  it("segura as peças nas linhas da parte", () => {
    expect(dentroDaQuadra([-3, 50])).toEqual([0, 20]);
    expect(dentroDaQuadra([-3, 5], "defesa")).toEqual([0, 20]);
    expect(dentroDaQuadra([23, 50], "defesa")).toEqual([20, 40]);
    expect(dentroDaQuadra([10, 27], "inteira")).toEqual([10, 27]);
  });

  it("a bola só entra no gol adversário", () => {
    expect(prenderBolaNaQuadra([10, -2], "inteira")).toEqual([10, -0.7]);
    expect(prenderBolaNaQuadra([10, 41], "inteira")).toEqual([10, 40]);
    expect(prenderBolaNaQuadra([10, -2], "defesa")).toEqual([10, 20]);
    expect(prenderBolaNaQuadra([10, 42], "defesa")).toEqual([10, 40]);
  });

  it("recusa parte que não existe e peça fora da defesa", () => {
    const desenho = comecarDesenho("1-2-1", "defesa");
    expect(() => lerDesenho({ ...desenho, parte: "metade" })).toThrow("Parte da quadra");
    const pecas = { ...desenho.inicio.pecas, F: [10, 5] };
    expect(() => lerDesenho({ ...desenho, inicio: { ...desenho.inicio, pecas } })).toThrow(
      "fora da parte",
    );
    const passo = { texto: "", movimentos: { F: { ate: [10, 30], via: [10, 2] } }, bola: "F" };
    expect(() => lerDesenho({ ...desenho, passos: [passo] })).toThrow("fora da parte");
  });

  it("uma tática é de uma parte só", () => {
    const nova = { id: "a", nome: "A", tipo: "Marcação" };
    const defesa = criarTatica({ ...nova, parte: "defesa", formacao: "2-2" });
    const ataque = criarTatica({ ...nova, formacao: "2-2" });
    const outra = { ...ataque.variantes[0], id: "variante-2" };
    expect(lerTatica(defesa)).toBe(defesa);
    expect(() => lerTatica({ ...defesa, variantes: [...defesa.variantes, outra] })).toThrow(
      "partes diferentes",
    );
  });
});

describe.each(LARGADAS)("%s, começando de %s", (parte, formacao) => {
  const desenho = desenharFormacao(formacao, parte);
  const { pecas, bola } = desenho.inicio;

  it("tem as duas equipes dentro das linhas, sem ninguém tapar ninguém", () => {
    expect(lerDesenho(desenho)).toBe(desenho);
    const esperadas = PECAS.filter((peca) => parte === "inteira" || peca !== "GA");
    expect(Object.keys(pecas).sort()).toEqual([...esperadas].sort());
    for (const ponto of Object.values(pecas)) expect(dentroDaQuadra(ponto, parte)).toEqual(ponto);
    expect(menorDistancia(desenho)).toBeGreaterThanOrEqual(1.8 * RECORTES[parte].escala);
  });

  it("cada goleiro está no seu gol", () => {
    expect(distancia(pecas.G!, [10, 40])).toBeLessThanOrEqual(4);
    if (pecas.GA) expect(distancia(pecas.GA, [10, 0])).toBeLessThanOrEqual(4);
  });

  it("a bola fica dentro da quadra", () => {
    const [x, y] = pontoDaBola({ pecas, bola }, parte);
    expect([x >= 0 && x <= 20, y >= 0 && y <= 40]).toEqual([true, true]);
  });

  it("tira e devolve os adversários e o goleiro para lugares que servem", () => {
    const sem = alternarGoleiro(alternarMarcadores(desenho));
    expect(Object.keys(sem.inicio.pecas).sort()).toEqual(["D", "E", "F", "P"]);
    const cheia = alternarGoleiro(alternarMarcadores(sem));
    expect(lerDesenho(cheia)).toBe(cheia);
    expect(Object.keys(cheia.inicio.pecas)).toHaveLength(Object.keys(pecas).length);
    expect(distancia(cheia.inicio.pecas.G!, [10, 40])).toBeLessThanOrEqual(4);
    expect(menorDistancia(cheia)).toBeGreaterThanOrEqual(1.8 * RECORTES[parte].escala);
  });

  it("gera uma tática com capa que mostra a bola", () => {
    const tatica = criarTatica({ id: "a", nome: "A", tipo: "Marcação", parte, formacao });
    expect(tatica.variantes[0].desenho).toEqual(desenho);
    expect(temCapaValida(tatica)).toBe(true);
    const [x, y] = pontoDaBola(desenho.inicio, parte);
    const { largura, altura } = janelaDaCapa(parte);
    const [esquerda, topo] = tatica.capa.canto;
    expect(x > esquerda && x < esquerda + largura && y > topo && y < topo + altura).toBe(true);
  });
});

it("na defesa, o adversário da bola parada deixa os 5 metros da regra", () => {
  for (const formacao of ["Escanteio", "Lateral"] as const) {
    const { pecas } = desenharFormacao(formacao, "defesa").inicio;
    for (const nosso of ["F", "D", "E", "P"] as const) {
      expect(distancia(pecas[nosso]!, pecas.X1!)).toBeGreaterThanOrEqual(5);
    }
  }
});

it("não há largada de uma parte na outra", () => {
  expect(() => desenharFormacao("Pressão alta" as Formacao)).toThrow("Pressão alta");
});

describe("o que cada um faz na defesa", () => {
  /** X1 tem a bola em [10, 24]; E está em [4.2, 31.4] e X3 em [2, 27.4]. */
  const defesa = comecarDesenho("1-2-1", "defesa");
  const comPassos = (...passos: Partial<Passo>[]): Desenho => ({
    ...defesa,
    passos: passos.map((passo) => ({ texto: "", movimentos: {}, bola: "X1", ...passo })),
  });

  it.each<[string, Peca, string, Desenho]>([
    [
      "chega perto de quem recebeu",
      "E",
      "Você aperta",
      comPassos({ bola: "X3", movimentos: { E: { ate: [3.2, 29.6] } } }),
    ],
    [
      "corre para longe da bola",
      "D",
      "Você corre",
      comPassos({ bola: "X3", movimentos: { D: { ate: [12.6, 32] } } }),
    ],
    [
      // X3 recebe em [2, 27,4]: chegar a 4 m dele ainda não é apertar.
      "se aproxima e para a 4 m",
      "F",
      "Você corre",
      comPassos({ bola: "X3", movimentos: { F: { ate: [6, 27.4] } } }),
    ],
    [
      "já estava perto e se afasta, ainda a menos de 3 m",
      "E",
      "Você corre",
      comPassos(
        { bola: "X3", movimentos: { E: { ate: [2.5, 28.9] } } },
        { bola: "X3", movimentos: { E: { ate: [4.7, 28.3] } } },
      ),
    ],
    [
      "erra o passe, aperta e bloqueia",
      "P",
      "Você perde a bola e bloqueia",
      comPassos(
        { bola: "P" },
        { bola: "X3", movimentos: { P: { ate: [3.2, 28] } }, bloqueio: "P" },
      ),
    ],
    ["fica no lugar", "F", "Você fica parado", comPassos({ bola: "X3" })],
    ["toma a bola do adversário", "P", "Você rouba a bola", comPassos({ bola: "P" })],
    [
      "toma a bola que o adversário largou",
      "P",
      "Você rouba a bola",
      comPassos({ bola: [10, 26] }, { bola: "P" }),
    ],
  ])("%s", (_, quem, frase, desenho) => {
    expect(descreverAcao(desenho, desenho.passos.length, quem as "F")).toBe(frase);
  });

  it("depois de roubar, volta a passar e receber; e quem erra perde a bola", () => {
    const desenho = comPassos({ bola: "P" }, { bola: "F" }, { bola: "X2" });
    expect(descreverAcao(desenho, 2, "P")).toBe("Você passa");
    expect(descreverAcao(desenho, 2, "F")).toBe("Você recebe");
    expect(descreverAcao(desenho, 3, "F")).toBe("Você perde a bola");
  });

  it("a seta da bola é do adversário quando ela sai dele", () => {
    const desenho = comPassos({ bola: [6, 30] }, { bola: "P" }, { bola: "F" });
    const donoDaBola = (numero: number) =>
      rastrosDoPasso(desenho, numero, null).find(({ peca }) => peca === "bola")!.dono;
    expect([1, 2, 3].map(donoDaBola)).toEqual(["adversario", "adversario", "nossa"]);
  });
});

describe("quadra inteira", () => {
  const inteira = comecarDesenho("3-1", "inteira");

  it("só há chute no gol adversário, e o da equipe", () => {
    const tipoDaBola = (desenho: Desenho) =>
      rastrosDoPasso(desenho, 1, null).find(({ peca }) => peca === "bola")!.tipo;
    const comBola = (de: Peca, ate: readonly [number, number]) =>
      tipoDaBola(passarBola(abrirPasso(passarBola(inteira, 0, de)), 1, ate));
    expect(comBola("P", [10, 0])).toBe("chute");
    expect(comBola("P", [10, 40])).toBe("passe");
    expect(comBola("X1", [10, 40])).toBe("passe");
    expect(comBola("GA", [12, 1.5])).toBe("passe");
  });

  it("a bola e a ponta da seta acompanham o tamanho da peça", () => {
    const [x, y] = pontoDaBola(inteira.inicio, "inteira");
    expect([x, y]).toEqual([expect.closeTo(11.2), expect.closeTo(37.55)]);
    const passe = rastrosDoPasso(passarBola(abrirPasso(inteira), 1, "F"), 1, null)[0]!;
    expect(distancia(passe.pontos.at(-1)!, [10, 33.6])).toBeCloseTo(1.25 * 1.5);
  });

  it("treina em metros, com a mesma tolerância", () => {
    const desenho = moverPeca(abrirPasso(inteira), 1, "P", [10, 10]);
    expect(conferirToque(desenho, 0, "P", [10, 11.9]).acertou).toBe(true);
    expect(conferirToque(desenho, 0, "P", [10, 12.1]).acertou).toBe(false);
    expect(conferirToque(desenho, 0, "F", quadroApos(desenho, 0).pecas.F!)).toMatchObject({
      acertou: true,
      ficaParado: true,
    });
  });

  it("a alça da curva fica mais longe da corrida, na medida das peças", () => {
    const folga = (parte: "defesa" | "inteira") => {
      const desenho = desenharFormacao("3-1", parte);
      const [x, y] = desenho.inicio.pecas.F!;
      const corre = moverPeca(abrirPasso(desenho), 1, "F", [x, y - 6]);
      return Math.abs(alcaDaCurva(corre, 1, "F")![0] - x);
    };
    expect(folga("inteira")).toBeCloseTo(folga("defesa") * 1.5);
  });

  it("a capa cresce com as peças e não sai da quadra", () => {
    expect(janelaDaCapa("inteira")).toEqual({ largura: 21, altura: 20.25 });
    const { canto } = escolherCapa(inteira);
    expect(canto[1] + 20.25).toBeCloseTo(42);
  });

  it("a bola no canto da quadra dá uma capa que cabe no link", () => {
    const tatica = criarTatica({
      id: "a",
      nome: "A",
      tipo: "Rotação",
      parte: "inteira",
      formacao: "3-1",
    });
    const [variante] = tatica.variantes;
    const desenho = passarBola(abrirPasso(variante.desenho), 1, [0, 0]);
    const capa = escolherCapa(desenho);
    expect(capa.canto).toEqual([-1.7, -2]);
    const noCanto = { ...tatica, capa, variantes: [{ ...variante, desenho }] } as Tatica;
    expect(lerLink(escreverLink(noCanto).split("#")[1]!)).toMatchObject({ tatica: { capa } });
  });
});

it("liga e desliga os adversários em qualquer parte", () => {
  for (const [parte, formacao] of LARGADAS) {
    expect(temMarcadores(alternarMarcadores(desenharFormacao(formacao, parte)))).toBe(false);
  }
});
