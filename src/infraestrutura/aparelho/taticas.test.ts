import AsyncStorage from "@react-native-async-storage/async-storage";
import { criarTatica } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import { sortearId, taticasNoAparelho } from "./taticas";

const tatica = (id: string): Tatica =>
  criarTatica({ id, nome: `Tática ${id}`, tipo: "Defesa", formacao: "2-2" });

beforeEach(() => AsyncStorage.clear());
afterEach(() => jest.restoreAllMocks());

it("devolve as guardadas, da mais nova para a mais antiga", async () => {
  expect(await taticasNoAparelho.ler()).toEqual({ taticas: [], danificadas: [] });
  expect(await taticasNoAparelho.guardar(tatica("m1"))).toBe(true);
  expect(await taticasNoAparelho.guardar(tatica("m2"))).toBe(true);
  expect(await taticasNoAparelho.ler()).toEqual({
    taticas: [tatica("m2"), tatica("m1")],
    danificadas: [],
  });
});

it("guardar de novo substitui a mesma tática", async () => {
  await taticasNoAparelho.guardar(tatica("m1"));
  await taticasNoAparelho.guardar({ ...tatica("m1"), nome: "Outro nome" });
  const { taticas } = await taticasNoAparelho.ler();
  expect(taticas.map(({ nome }) => nome)).toEqual(["Outro nome"]);
});

it.each([
  ["texto que não é JSON", "{quebrado"],
  ["desenho com peça fora da quadra", JSON.stringify(comPecaFora())],
  ["tática guardada com o id de outra", JSON.stringify(tatica("m9"))],
])("separa a danificada, sem apagar nem derrubar as outras: %s", async (_, valor) => {
  await taticasNoAparelho.guardar(tatica("m1"));
  await AsyncStorage.setItem("prancheta:tatica:m2", valor);
  await AsyncStorage.setItem("prancheta:posicao", "E");
  const { taticas, danificadas } = await taticasNoAparelho.ler();
  expect(taticas.map(({ id }) => id)).toEqual(["m1"]);
  expect(danificadas).toEqual(["m2"]);
  expect(await AsyncStorage.getItem("prancheta:tatica:m2")).toBe(valor);
});

it("avisa que não guardou quando o aparelho recusa ou está cheio", async () => {
  jest.spyOn(AsyncStorage, "setItem").mockRejectedValue(new Error("QuotaExceededError"));
  expect(await taticasNoAparelho.guardar(tatica("m1"))).toBe(false);
});

it("não guarda o que não conseguiria ler depois", async () => {
  expect(await taticasNoAparelho.guardar(comPecaFora())).toBe(false);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});

it("falha, em vez de dizer que não há táticas, quando o aparelho não deixa ler", async () => {
  jest.spyOn(AsyncStorage, "getAllKeys").mockRejectedValue(new Error("bloqueado"));
  await expect(taticasNoAparelho.ler()).rejects.toThrow("bloqueado");
});

it("sorteia ids diferentes, que servem de endereço e ordenam por criação", () => {
  jest.spyOn(Date, "now").mockReturnValueOnce(1_800_000_000_000).mockReturnValue(1_800_000_000_001);
  const [antes, depois] = [sortearId(), sortearId()];
  expect(antes).toMatch(/^[a-z0-9-]+$/);
  expect(antes < depois).toBe(true);
  expect(new Set(Array.from({ length: 200 }, sortearId)).size).toBe(200);
});

function comPecaFora(): Tatica {
  const boa = tatica("m2");
  const [variante] = boa.variantes;
  const pecas = { ...variante.desenho.inicio.pecas, P: [90, 1] as const };
  const desenho = { ...variante.desenho, inicio: { ...variante.desenho.inicio, pecas } };
  return { ...boa, variantes: [{ ...variante, desenho }] };
}
