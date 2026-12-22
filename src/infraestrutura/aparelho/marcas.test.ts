import AsyncStorage from "@react-native-async-storage/async-storage";
import { criarTatica } from "@/dominio/tatica/criar";
import { marcasNoAparelho } from "./marcas";
import { taticasNoAparelho } from "./taticas";
import { treinosNoAparelho } from "./treinos";

beforeEach(() => AsyncStorage.clear());

const estudadas = async () => [...(await marcasNoAparelho.ler()).estudadas].sort();
const MINHA = criarTatica({ id: "minha", nome: "Minha", tipo: "Rotação", formacao: "3-1" });

it("guarda uma chave por tática, e a chave existir é a marca", async () => {
  expect(await marcasNoAparelho.marcar("estudo", "diagonal", true)).toBe(true);
  expect(await marcasNoAparelho.marcar("estudo", "minha", true)).toBe(true);
  expect(await estudadas()).toEqual(["diagonal", "minha"]);
  expect(await marcasNoAparelho.marcar("estudo", "diagonal", false)).toBe(true);
  expect(await AsyncStorage.getAllKeys()).toEqual(["prancheta:estudo:minha"]);
  expect(await estudadas()).toEqual(["minha"]);
});

it("arquivar e já estudei são marcas separadas da mesma tática", async () => {
  await marcasNoAparelho.marcar("estudo", "minha", true);
  await marcasNoAparelho.marcar("arquivo", "minha", true);
  expect((await AsyncStorage.getAllKeys()).toSorted()).toEqual([
    "prancheta:arquivada:minha",
    "prancheta:estudo:minha",
  ]);
  await marcasNoAparelho.marcar("estudo", "minha", false);
  expect([...(await marcasNoAparelho.ler()).arquivadas]).toEqual(["minha"]);
});

it("uma marca com qualquer valor vale, porque só a chave conta", async () => {
  await AsyncStorage.setItem("prancheta:estudo:diagonal", "");
  expect(await estudadas()).toEqual(["diagonal"]);
});

it("não mexe na tática, nem vira tática ou treino para quem lê os outros prefixos", async () => {
  await taticasNoAparelho.guardar(MINHA);
  const antes = await AsyncStorage.getItem("prancheta:tatica:minha");
  await marcasNoAparelho.marcar("estudo", "minha", true);
  expect(await AsyncStorage.getItem("prancheta:tatica:minha")).toBe(antes);
  expect(await taticasNoAparelho.ler()).toEqual({
    taticas: [MINHA],
    danificadas: [],
    futuras: [],
    tipos: [],
  });
  expect(await treinosNoAparelho.ler()).toEqual({ bons: [], danificados: [], futuros: [] });
});

it("diz quando não gravou, e conta quando o que falta é espaço", async () => {
  const cheio = Object.assign(new Error("cheio"), { name: "QuotaExceededError" });
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("bloqueado"));
  expect(await marcasNoAparelho.marcar("estudo", "minha", true)).toBe(false);
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(cheio);
  await expect(marcasNoAparelho.marcar("estudo", "minha", true)).rejects.toBe(cheio);
  expect(await estudadas()).toEqual([]);
  await marcasNoAparelho.marcar("estudo", "minha", true);
  jest.mocked(AsyncStorage.removeItem).mockRejectedValueOnce(new Error("bloqueado"));
  expect(await marcasNoAparelho.marcar("estudo", "minha", false)).toBe(false);
  expect(await estudadas()).toEqual(["minha"]);
});
