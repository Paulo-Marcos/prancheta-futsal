import { ehTreinoDeVersaoFutura, lerTreino } from "./lerTreino";
import {
  acharFaltas,
  arrematarTreino,
  cancelarTreino,
  copiarTreino,
  criarTreino,
  duracaoDe,
  estaCompleto,
  manterCancelamento,
  mudarComeco,
  mudouTreino,
  reativarTreino,
  terminaNoDiaSeguinte,
  type Item,
  type Treino,
} from "./treino";

const TATICA: Item = {
  id: "item-1",
  tipo: "tatica",
  minutos: 20,
  tatica: { id: "escanteio", nome: "Escanteio" },
  variante: { id: "v1", nome: "Segundo pau" },
};
const ATIVIDADE: Item = { id: "item-2", tipo: "atividade", minutos: 15, nome: "Aquecimento" };
const TREINO: Treino = {
  ...criarTreino({ id: "t1", dia: "2026-12-22" }),
  foco: "Bola parada",
  local: "Ginásio do bairro",
  roteiro: [TATICA, ATIVIDADE],
};

it("nasce das 20h às 21h30, só faltando foco e local", () => {
  const novo = criarTreino({ id: "t1", dia: "2026-12-22" });
  expect(duracaoDe(novo)).toBe(90);
  expect(acharFaltas(novo)).toEqual({
    foco: "Diga o foco do treino.",
    local: "Diga onde vai ser.",
    termina: null,
  });
  expect(estaCompleto(novo)).toBe(false);
  expect(estaCompleto(TREINO)).toBe(true);
});

it("o fim acompanha o começo, sem mudar a duração", () => {
  expect(mudarComeco(TREINO, "19:00")).toMatchObject({ comeca: "19:00", termina: "20:30" });
  const tarde = mudarComeco(TREINO, "23:00");
  expect(tarde.termina).toBe("00:30");
  expect(terminaNoDiaSeguinte(tarde)).toBe(true);
  expect(duracaoDe(tarde)).toBe(90);
  expect(tarde.dia).toBe("2026-12-22");
});

it("não aceita fim igual ao começo", () => {
  const parado = { ...TREINO, termina: TREINO.comeca };
  expect(acharFaltas(parado).termina).toBe("Escolha um fim diferente do começo.");
});

it("copia com o roteiro, e a cópia de um cancelado nasce valendo", () => {
  const copia = copiarTreino(cancelarTreino(TREINO), { id: "t2", dia: "2026-12-29" });
  expect(copia).toEqual({ ...TREINO, id: "t2", dia: "2026-12-29" });
  expect("cancelado" in copia).toBe(false);
});

it("cancela sem perder nada e reativa igual ao que era", () => {
  const cancelado = cancelarTreino(TREINO);
  expect(cancelado).toEqual({ ...TREINO, cancelado: true });
  expect(reativarTreino(cancelado)).toEqual(TREINO);
});

it("editar não cancela nem reativa: vale o que está guardado", () => {
  const editado = { ...TREINO, foco: "Outro" };
  expect(manterCancelamento(editado, cancelarTreino(TREINO))).toEqual(cancelarTreino(editado));
  expect(manterCancelamento(cancelarTreino(editado), TREINO)).toEqual(editado);
});

it("tira espaço sobrando e o objetivo em branco", () => {
  const limpo = arrematarTreino({ ...TREINO, foco: " Bola parada ", objetivo: "  " });
  expect(limpo).toEqual(TREINO);
  expect(arrematarTreino({ ...TREINO, objetivo: " Sair " }).objetivo).toBe("Sair");
});

it("só conta como mudança o que muda o que vai ser gravado", () => {
  const cancelado = cancelarTreino({ ...TREINO, objetivo: "Sair" });
  expect(mudouTreino(cancelado, { ...cancelado })).toBe(false);
  expect(mudouTreino(cancelado, { ...cancelado, objetivo: "Sair ", foco: " Bola parada" })).toBe(
    false,
  );
  expect(mudouTreino(TREINO, { ...TREINO, objetivo: undefined })).toBe(false);
  expect(mudouTreino(TREINO, { ...TREINO, roteiro: [ATIVIDADE, TATICA] })).toBe(true);
  expect(mudouTreino(cancelado, { ...cancelado, objetivo: "" })).toBe(true);
});

describe("ler de fora", () => {
  it("aceita o que o app grava", () => {
    for (const treino of [
      TREINO,
      cancelarTreino(TREINO),
      { ...TREINO, objetivo: "x", roteiro: [] },
    ]) {
      expect(lerTreino(JSON.parse(JSON.stringify(treino)))).toEqual(treino);
    }
  });

  const comItem = (item: object) => ({ ...TREINO, roteiro: [item] });
  it.each<[string, unknown]>([
    ["o que não é objeto", []],
    ["versão que não conhece", { ...TREINO, versao: 2 }],
    ["foco em branco", { ...TREINO, foco: " " }],
    ["sem local", { ...TREINO, local: "" }],
    ["dia que não existe", { ...TREINO, dia: "2027-02-29" }],
    ["dia com hora e fuso", { ...TREINO, dia: "2026-12-22T23:00:00Z" }],
    ["hora que não existe", { ...TREINO, comeca: "24:00" }],
    ["fim igual ao começo", { ...TREINO, termina: "20:00" }],
    ["objetivo que não é texto", { ...TREINO, objetivo: 1 }],
    ["cancelado falso", { ...TREINO, cancelado: false }],
    ["sem roteiro", { ...TREINO, roteiro: undefined }],
    ["dois itens com o mesmo id", { ...TREINO, roteiro: [TATICA, { ...ATIVIDADE, id: "item-1" }] }],
    ["item sem id", comItem({ ...ATIVIDADE, id: "" })],
    ["minutos quebrados", comItem({ ...ATIVIDADE, minutos: 7.5 })],
    ["item sem tempo", comItem({ ...ATIVIDADE, minutos: 0 })],
    ["tática sem variante", comItem({ ...TATICA, variante: undefined })],
    ["atividade com tática junto", comItem({ ...ATIVIDADE, tatica: TATICA.tatica })],
    ["tática com nome de atividade", comItem({ ...TATICA, nome: "Aquecimento" })],
    ["tipo desconhecido", comItem({ ...ATIVIDADE, tipo: "jogo" })],
  ])("recusa %s", (_, valor) => {
    expect(() => lerTreino(valor)).toThrow();
  });

  it("separa versão futura de estragado", () => {
    expect(ehTreinoDeVersaoFutura({ ...TREINO, versao: 2 })).toBe(true);
    expect(ehTreinoDeVersaoFutura({ ...TREINO, versao: 0 })).toBe(false);
    expect(ehTreinoDeVersaoFutura({ ...TREINO, dia: "ontem" })).toBe(false);
    expect(ehTreinoDeVersaoFutura(null)).toBe(false);
  });
});
