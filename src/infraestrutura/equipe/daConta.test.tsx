import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render } from "@testing-library/react-native";
import Raiz from "../../../app/_layout";
import * as configuracao from "./configuracao";

jest.mock("./configuracao", () => ({ __esModule: true, EQUIPE_LIGADA: false }));

jest.mock("expo-font", () => ({ useFonts: () => [false, null] }));
jest.mock("expo-router", () => ({ Stack: () => null }));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));

const DA_PESSOA = { "prancheta:tatica:minha": "{}", "prancheta:posicao": "P", outro: "app" };
const DA_CONTA = { "prancheta:equipe:sessao": "{}", "prancheta:equipe:convite": "abc" };

async function abrir(ligada: boolean) {
  jest.replaceProperty(configuracao, "EQUIPE_LIGADA", ligada);
  await AsyncStorage.clear();
  await AsyncStorage.multiSet(Object.entries({ ...DA_PESSOA, ...DA_CONTA }));
  await render(<Raiz />);
  await act(() => new Promise<void>((pronto) => setTimeout(pronto, 0)));
  return Object.fromEntries(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()));
}

it("desligada, a abertura apaga o que era da conta e nada mais", async () => {
  expect(await abrir(false)).toEqual(DA_PESSOA);
});

it("ligada, não apaga nada", async () => {
  expect(await abrir(true)).toEqual({ ...DA_PESSOA, ...DA_CONTA });
});

it("aparelho que não deixa apagar não derruba a abertura", async () => {
  jest.mocked(AsyncStorage.getAllKeys).mockRejectedValueOnce(new Error("não deu"));
  await expect(abrir(false)).resolves.toBeDefined();
});
