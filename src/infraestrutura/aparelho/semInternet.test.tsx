import { render } from "@testing-library/react-native";
import { Platform } from "react-native";
import Raiz from "../../../app/_layout";
import { ligarSemInternet } from "./semInternet";

jest.mock("expo-font", () => ({ useFonts: () => [false, null] }));
jest.mock("expo-router", () => ({ Stack: () => null }));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));

const mockChave = { ligado: true };
// O teste vale com a chave do projeto ligada ou desligada.
jest.mock("./semInternet.json", () => ({
  get ligado() {
    return mockChave.ligado;
  },
}));

const register = jest.fn(() => Promise.resolve());
const ouvir = jest.fn();
const dublar = (nome: string, value: unknown) =>
  Object.defineProperty(globalThis, nome, { value, configurable: true, writable: true });
const originais = { navigator: globalThis.navigator, window: globalThis.window };

beforeEach(() => {
  jest.clearAllMocks();
  mockChave.ligado = true;
  jest.replaceProperty(Platform, "OS", "web");
  dublar("__DEV__", false);
  dublar("document", { readyState: "complete" });
  dublar("navigator", { serviceWorker: { register } });
});
afterEach(() => {
  jest.restoreAllMocks();
  dublar("__DEV__", true);
  dublar("navigator", originais.navigator);
  dublar("window", originais.window);
  Reflect.deleteProperty(globalThis, "document");
});

it("o app liga o abrir sem internet ao abrir", async () => {
  await render(<Raiz />);
  expect(register).toHaveBeenCalledTimes(1);
  expect(register).toHaveBeenCalledWith(expect.stringMatching(/\/sw\.js$/));
});

it("espera a página carregar, para não disputar a rede com ela", () => {
  dublar("document", { readyState: "interactive" });
  dublar("window", { addEventListener: ouvir });
  ligarSemInternet();
  expect(register).not.toHaveBeenCalled();
  const [evento, aoCarregar] = ouvir.mock.calls[0] as [string, () => void];
  expect(evento).toBe("load");
  aoCarregar();
  expect(register).toHaveBeenCalledTimes(1);
});

it.each([
  ["navegador sem suporte", {}],
  ["registro recusado", { serviceWorker: { register: () => Promise.reject(new Error("não")) } }],
])("%s: segue sem erro", async (_caso, navegador) => {
  dublar("navigator", navegador);
  expect(() => ligarSemInternet()).not.toThrow();
  // Uma promessa recusada sem dono derrubaria o teste aqui.
  await new Promise((pronto) => setTimeout(pronto, 0));
});

it.each(["ios", "android"] as const)("no app de %s não faz nada", (sistema) => {
  jest.replaceProperty(Platform, "OS", sistema);
  ligarSemInternet();
  expect(register).not.toHaveBeenCalled();
});

it("em desenvolvimento não faz nada: esconderia o código que acabou de mudar", () => {
  dublar("__DEV__", true);
  ligarSemInternet();
  expect(register).not.toHaveBeenCalled();
});

it("com a chave desligada não faz nada: quem tira o que já existe é a exportação", () => {
  mockChave.ligado = false;
  ligarSemInternet();
  expect(register).not.toHaveBeenCalled();
});
