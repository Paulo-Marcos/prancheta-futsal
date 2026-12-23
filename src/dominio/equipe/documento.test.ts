import { criarTatica } from "../tatica/criar";
import { lerTatica } from "../tatica/lerTatica";
import type { Tatica } from "../tatica/tatica";
import { criarTreino, type Treino } from "../treino/treino";
import { ehIgual, prepararTatica, prepararTreino, retomarTatica } from "./documento";

const TATICA = criarTatica({ id: "a", nome: "Saída", tipo: "Rotação", formacao: "3-1" });
const [PRINCIPAL] = TATICA.variantes;
const TREINO: Treino = {
  ...criarTreino({ id: "t", dia: "2027-01-10" }),
  foco: "Saída",
  local: "Ginásio",
};
const MEIO_EMOJI = "\ud83e";

describe("o que vai para o banco tem só os campos do formato", () => {
  it("da tática sai o que sobrou de outra versão, em qualquer altura", () => {
    const passo = { texto: "", movimentos: { F: { ate: [1, 2, 3] } }, bola: "F", cor: "azul" };
    const comSobra = {
      ...TATICA,
      versaoAntiga: 1,
      capa: { passo: -1, canto: [0, 1], zoom: 2 },
      variantes: [
        { ...PRINCIPAL, extra: 1, desenho: { ...PRINCIPAL.desenho, passos: [passo], grade: true } },
      ],
    } as unknown as Tatica;
    expect(prepararTatica(comSobra)).toEqual({
      ...TATICA,
      capa: { passo: 0, canto: [0, 1] },
      variantes: [
        {
          ...PRINCIPAL,
          desenho: {
            ...PRINCIPAL.desenho,
            passos: [{ texto: "", movimentos: { F: { ate: [1, 2] } }, bola: "F" }],
          },
        },
      ],
    });
  });

  it("o que já está limpo sai igual, e continua abrindo no app", () => {
    expect(prepararTatica(TATICA)).toEqual(TATICA);
    expect(lerTatica(prepararTatica(TATICA))).toEqual(TATICA);
  });

  it("os vídeos ficam no celular: o banco ainda não os guarda, e a orientação vai", () => {
    const comVideo = { ...TATICA, texto: "Sem pressa.", videos: [{ url: "https://youtu.be/a" }] };
    expect(prepararTatica(comVideo)).toEqual({ ...TATICA, texto: "Sem pressa." });
  });

  it("a metade de emoji sai de todos os textos, também dos de dentro", () => {
    const suja: Tatica = {
      ...TATICA,
      nome: `Saída${MEIO_EMOJI}`,
      variantes: [{ ...PRINCIPAL, quandoUsar: `Sempre 🧤${MEIO_EMOJI}` }],
    };
    const limpa = prepararTatica(suja);
    expect([limpa.nome, limpa.variantes[0].quandoUsar]).toEqual(["Saída", "Sempre 🧤"]);
    const roteiro = [
      { id: "i", tipo: "atividade", minutos: 5, nome: `Aquece${MEIO_EMOJI}` },
    ] as const;
    expect(prepararTreino({ ...TREINO, roteiro }).roteiro[0]).toMatchObject({ nome: "Aquece" });
  });

  it("o treino cancelado continua cancelado, e o outro não ganha o campo", () => {
    expect(prepararTreino({ ...TREINO, cancelado: true }).cancelado).toBe(true);
    expect("cancelado" in prepararTreino(TREINO)).toBe(false);
    expect("objetivo" in prepararTreino({ ...TREINO, objetivo: "  " })).toBe(false);
  });
});

describe("retomar um rascunho", () => {
  it("sem nome, volta o que a tática tinha", () => {
    expect(retomarTatica({ ...TATICA, nome: "  " }, TATICA).nome).toBe("Saída");
    expect(retomarTatica({ ...TATICA, nome: "" }, undefined).nome).toBe("Sem nome");
  });

  it("o passo aberto em branco não volta, e o desenhado sim", () => {
    const desenhado = {
      texto: "F passa.",
      movimentos: {},
      bola: "P" as const,
    };
    const emBranco = { texto: "", movimentos: {}, bola: "P" as const };
    const desenho = { ...PRINCIPAL.desenho, passos: [desenhado, emBranco] };
    const rascunho: Tatica = { ...TATICA, variantes: [{ ...PRINCIPAL, desenho }] };
    expect(retomarTatica(rascunho, TATICA).variantes[0].desenho.passos).toEqual([desenhado]);
  });
});

it("dizer a mesma coisa não depende da ordem dos campos, e depende da ordem da lista", () => {
  expect(ehIgual({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1, c: undefined })).toBe(true);
  expect(ehIgual({ b: [1, 2] }, { b: [2, 1] })).toBe(false);
  expect(ehIgual([1], { 0: 1 })).toBe(false);
  expect(ehIgual({ a: null }, {})).toBe(false);
});
