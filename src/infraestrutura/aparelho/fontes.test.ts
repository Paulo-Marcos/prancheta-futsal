import { Platform } from "react-native";
import { adiantarFontes } from "./fontes";

const pesos = ["400", "800"].map((peso) => ({ peso, load: jest.fn(() => Promise.resolve()) }));
beforeEach(() => Object.assign(globalThis, { document: { fonts: pesos } }));
afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, "document");
});

it("no navegador, busca todos os pesos antes de alguém usá-los", () => {
  jest.replaceProperty(Platform, "OS", "web");
  adiantarFontes();
  expect(pesos.map(({ load }) => load.mock.calls.length)).toEqual([1, 1]);
});

it("no aparelho não faz nada: a abertura já espera por elas", () => {
  pesos.forEach(({ load }) => load.mockClear());
  jest.replaceProperty(Platform, "OS", "ios");
  adiantarFontes();
  expect(pesos.map(({ load }) => load.mock.calls.length)).toEqual([0, 0]);
});
