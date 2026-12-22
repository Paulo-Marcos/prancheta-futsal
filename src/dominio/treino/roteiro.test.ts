import { criarTatica } from "../tatica/criar";
import type { Tatica } from "../tatica/tatica";
import {
  acharPrimeiraTatica,
  acharTaticaDoItem,
  colocarAtividade,
  colocarTaticas,
  moverItem,
  nomearItem,
  somarMinutos,
  tirarItem,
  trocarMinutos,
} from "./roteiro";
import type { Item, ItemDeTatica } from "./treino";

const nova = (id: string, nome: string): Tatica =>
  criarTatica({ id, nome, tipo: "Rotação", formacao: "3-1" });
const RODA = nova("roda", "Roda");
const CANTO = nova("canto", "Canto");
const escolha = (tatica: Tatica) => ({ tatica, variante: tatica.variantes[0] });

const ROTEIRO = colocarTaticas(colocarAtividade([], { nome: " Aquecimento ", minutos: 10 }), [
  escolha(RODA),
  escolha(CANTO),
]);
const ids = (roteiro: readonly Item[]) => roteiro.map(({ id }) => id);

it("junta táticas e atividades na ordem, cada item com seu id", () => {
  expect(ROTEIRO).toEqual([
    { id: "item-1", tipo: "atividade", nome: "Aquecimento", minutos: 10 },
    {
      id: "item-2",
      tipo: "tatica",
      minutos: 15,
      tatica: { id: "roda", nome: "Roda" },
      variante: { id: "variante-1", nome: "Principal" },
    },
    expect.objectContaining({ id: "item-3", tatica: { id: "canto", nome: "Canto" } }),
  ]);
  expect(somarMinutos(ROTEIRO)).toBe(40);
});

it("nunca repete id, mesmo depois de tirar um do meio", () => {
  const depois = colocarTaticas(tirarItem(ROTEIRO, "item-2"), [escolha(RODA)]);
  expect(new Set(ids(depois)).size).toBe(3);
});

it("move para cima, para baixo e para a ponta", () => {
  expect(ids(moverItem(ROTEIRO, "item-1", 1))).toEqual(["item-2", "item-1", "item-3"]);
  expect(ids(moverItem(ROTEIRO, "item-3", 0))).toEqual(["item-3", "item-1", "item-2"]);
  expect(ids(moverItem(ROTEIRO, "item-1", 99))).toEqual(["item-2", "item-3", "item-1"]);
  expect(moverItem(ROTEIRO, "item-1", -1)).toBe(ROTEIRO);
  expect(moverItem(ROTEIRO, "outro", 0)).toBe(ROTEIRO);
});

it("troca os minutos só do item pedido", () => {
  expect(trocarMinutos(ROTEIRO, "item-2", 30).map(({ minutos }) => minutos)).toEqual([10, 30, 15]);
});

describe("tática que sumiu do aparelho", () => {
  const item = ROTEIRO[1] as ItemDeTatica;

  it("acha a tática e a variante certas", () => {
    expect(acharTaticaDoItem(item, [CANTO, RODA])).toEqual(escolha(RODA));
  });

  it("dá por sumida sem a tática ou sem a variante", () => {
    expect(acharTaticaDoItem(item, [CANTO])).toBeNull();
    const [principal] = RODA.variantes;
    const semVariante = { ...RODA, variantes: [{ ...principal, id: "outra" }] as const };
    expect(acharTaticaDoItem(item, [semVariante])).toBeNull();
  });

  it("mostra o nome de hoje, ou o guardado quando ela sumiu", () => {
    const renomeada = { ...RODA, nome: "Roda dupla" };
    expect(nomearItem(item, acharTaticaDoItem(item, [renomeada]))).toEqual({
      nome: "Roda dupla",
      variante: "Principal",
    });
    expect(nomearItem(item, null)).toEqual({ nome: "Roda", variante: "Principal" });
  });

  it("estuda a primeira que ainda abre", () => {
    expect(acharPrimeiraTatica(ROTEIRO, [RODA, CANTO])?.tatica).toBe(RODA);
    expect(acharPrimeiraTatica(ROTEIRO, [CANTO])?.tatica).toBe(CANTO);
    expect(acharPrimeiraTatica(ROTEIRO, [])).toBeNull();
  });
});
