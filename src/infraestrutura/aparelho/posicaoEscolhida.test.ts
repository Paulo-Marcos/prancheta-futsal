import AsyncStorage from "@react-native-async-storage/async-storage";
import { guardarPosicaoEscolhida, lerPosicaoEscolhida } from "./posicaoEscolhida";

beforeEach(() => AsyncStorage.clear());

it("devolve a posição guardada neste aparelho", async () => {
  await guardarPosicaoEscolhida("P");
  expect(await lerPosicaoEscolhida()).toBe("P");
});

it("trata o que não é posição como nunca escolhida", async () => {
  expect(await lerPosicaoEscolhida()).toBeNull();
  await AsyncStorage.setItem("prancheta:posicao", "X1");
  expect(await lerPosicaoEscolhida()).toBeNull();
});

it("não interrompe o estudo quando o aparelho recusa ler ou gravar", async () => {
  jest.spyOn(AsyncStorage, "getItem").mockRejectedValueOnce(new Error("bloqueado"));
  jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("bloqueado"));
  await expect(guardarPosicaoEscolhida("D")).resolves.toBeUndefined();
  await expect(lerPosicaoEscolhida()).resolves.toBeNull();
});
