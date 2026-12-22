import AsyncStorage from "@react-native-async-storage/async-storage";
import { criarTreino, type Treino } from "@/dominio/treino/treino";
import { treinosNoAparelho } from "./treinos";

const treino = (id: string): Treino => ({
  ...criarTreino({ id, dia: "2026-12-22" }),
  foco: `Foco ${id}`,
  local: "Ginásio",
});
const NADA = { bons: [], danificados: [], futuros: [] };

beforeEach(() => AsyncStorage.clear());
afterEach(() => jest.restoreAllMocks());

it("começa vazio, guarda, devolve e substitui o mesmo treino", async () => {
  expect(await treinosNoAparelho.ler()).toEqual(NADA);
  expect(await treinosNoAparelho.guardar(treino("m1"))).toBe(true);
  expect(await treinosNoAparelho.guardar({ ...treino("m1"), foco: "Outro" })).toBe(true);
  expect(await treinosNoAparelho.ler()).toEqual({
    ...NADA,
    bons: [{ ...treino("m1"), foco: "Outro" }],
  });
});

it.each([
  ["texto que não é JSON", "{quebrado"],
  ["dia que não existe", JSON.stringify({ ...treino("m2"), dia: "2027-02-29" })],
  ["guardado com o id de outro", JSON.stringify(treino("m9"))],
])("separa o danificado, sem apagar nem derrubar os outros: %s", async (_, valor) => {
  await treinosNoAparelho.guardar(treino("m1"));
  await AsyncStorage.setItem("prancheta:treino:m2", valor);
  await AsyncStorage.setItem("prancheta:tatica:m3", "{outro prefixo");
  const { bons, danificados } = await treinosNoAparelho.ler();
  expect(bons.map(({ id }) => id)).toEqual(["m1"]);
  expect(danificados).toEqual(["m2"]);
  expect(await AsyncStorage.getItem("prancheta:treino:m2")).toBe(valor);
});

it("não chama de danificado o que veio de um app mais novo, nem o apaga", async () => {
  const valor = JSON.stringify({ ...treino("m2"), versao: 2, roteiro: "outro formato" });
  await AsyncStorage.setItem("prancheta:treino:m2", valor);
  expect(await treinosNoAparelho.ler()).toEqual({ ...NADA, futuros: ["m2"] });
  expect(await AsyncStorage.getItem("prancheta:treino:m2")).toBe(valor);
});

it("avisa que não guardou quando o aparelho recusa", async () => {
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("QuotaExceededError"));
  expect(await treinosNoAparelho.guardar(treino("m1"))).toBe(false);
});

it("não guarda o que não conseguiria ler depois", async () => {
  expect(await treinosNoAparelho.guardar({ ...treino("m1"), foco: "" })).toBe(false);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});

it("falha, em vez de dizer que não há treinos, quando o aparelho não deixa ler", async () => {
  jest.mocked(AsyncStorage.getAllKeys).mockRejectedValueOnce(new Error("bloqueado"));
  await expect(treinosNoAparelho.ler()).rejects.toThrow("bloqueado");
});
