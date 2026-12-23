import AsyncStorage from "@react-native-async-storage/async-storage";
import { criarTatica } from "@/dominio/tatica/criar";
import { limparSeDesligada } from "./desligada";
import { ficarComOQueEspera } from "./lugar";
import { guardarRascunho } from "./rascunhos";

jest.mock("./configuracao", () => ({ EQUIPE_LIGADA: false }));

const TATICA = criarTatica({ id: "a1", nome: "Do ônibus", tipo: "Rotação", formacao: "3-1" });
const RASCUNHO = "prancheta:equipe:rascunho:leoes:dani:tatica:a1";
const DANI = { equipeId: "leoes", pessoaId: "dani" };
const NO_CELULAR = "prancheta:tatica:a1";

async function desligar(resgatar: () => Promise<unknown> = ficarComOQueEspera) {
  await limparSeDesligada(resgatar);
  return [...(await AsyncStorage.getAllKeys())].sort();
}

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem("prancheta:equipe:sessao", "{}");
  await guardarRascunho(DANI, { tipo: "tatica", registro: TATICA, revisao: "r1", pronto: true });
});

it("desligada a equipe, o que ela não chegou a ver fica no celular", async () => {
  expect(await desligar()).toEqual([NO_CELULAR]);
  expect(JSON.parse((await AsyncStorage.getItem(NO_CELULAR))!)).toEqual(TATICA);
});

it("se não coube, a sessão sai e o rascunho espera a abertura seguinte", async () => {
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("cheio"));
  expect(await desligar()).toEqual([RASCUNHO]);
  expect(await desligar()).toEqual([NO_CELULAR]);
});

it("se o código que resgata não chegou, a sessão sai e o rascunho espera a abertura seguinte", async () => {
  expect(await desligar(() => Promise.reject(new Error("sem sinal")))).toEqual([RASCUNHO]);
  expect(await desligar()).toEqual([NO_CELULAR]);
});

it("sem nada por enviar, nem busca o código que resgata", async () => {
  await AsyncStorage.removeItem(RASCUNHO);
  const resgatar = jest.fn();
  expect(await desligar(resgatar)).toEqual([]);
  expect(resgatar).not.toHaveBeenCalled();
});
