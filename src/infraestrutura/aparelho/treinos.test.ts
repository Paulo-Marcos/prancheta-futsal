import AsyncStorage from "@react-native-async-storage/async-storage";
import { cancelarTreino, criarTreino, type Treino } from "@/dominio/treino/treino";
import { RegistroIlegivel } from "./registros";
import { mudarTreino, treinosNoAparelho } from "./treinos";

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

it("sem espaço, falha contando isso, ao guardar e ao mudar", async () => {
  const cheio = Object.assign(new Error("cheio"), { name: "QuotaExceededError" });
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(cheio).mockRejectedValueOnce(cheio);
  await expect(treinosNoAparelho.guardar(treino("m1"))).rejects.toBe(cheio);
  await expect(mudarTreino(treino("m1"), cancelarTreino)).rejects.toBe(cheio);
});

it("guarda os textos sem o que não se vê", async () => {
  await treinosNoAparelho.guardar({ ...treino("m1"), foco: "\u200e Bola \u2066 parada" });
  expect((await treinosNoAparelho.ler()).bons).toEqual([{ ...treino("m1"), foco: "Bola parada" }]);
});

it("não guarda o que não conseguiria ler depois", async () => {
  expect(await treinosNoAparelho.guardar({ ...treino("m1"), foco: "" })).toBe(false);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});

it("falha, em vez de dizer que não há treinos, quando o aparelho não deixa ler", async () => {
  jest.mocked(AsyncStorage.getAllKeys).mockRejectedValueOnce(new Error("bloqueado"));
  await expect(treinosNoAparelho.ler()).rejects.toThrow("bloqueado");
});

describe("mudar um que já está guardado", () => {
  const CHAVE = "prancheta:treino:m1";
  const lido = treino("m1");

  it("mexe no que está no aparelho agora, não no que a tela leu", async () => {
    await treinosNoAparelho.guardar({ ...lido, local: "Mudado em outra aba" });
    expect(await mudarTreino(lido, cancelarTreino)).toBe(true);
    const { bons } = await treinosNoAparelho.ler();
    expect(bons).toEqual([{ ...lido, local: "Mudado em outra aba", cancelado: true }]);
  });

  it("sumiu do aparelho: guarda o que a tela tinha", async () => {
    expect(await mudarTreino(lido, cancelarTreino)).toBe(true);
    expect((await treinosNoAparelho.ler()).bons).toEqual([cancelarTreino(lido)]);
  });

  it.each([
    ["danificado", "{quebrado"],
    ["de versão futura", JSON.stringify({ ...lido, versao: 2 })],
  ])("não passa por cima de um %s", async (_, valor) => {
    await AsyncStorage.setItem(CHAVE, valor);
    await expect(mudarTreino(lido, cancelarTreino)).rejects.toThrow(RegistroIlegivel);
    expect(await AsyncStorage.getItem(CHAVE)).toBe(valor);
  });

  it("diz que não guardou quando o aparelho não deixa ler", async () => {
    jest.mocked(AsyncStorage.getAllKeys).mockRejectedValueOnce(new Error("bloqueado"));
    expect(await mudarTreino(lido, cancelarTreino)).toBe(false);
  });
});
