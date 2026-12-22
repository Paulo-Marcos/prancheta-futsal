import { Platform } from "react-native";
import { mostrarQuemTemFoco } from "./mostrarQuemTemFoco";

const scrollIntoView = jest.fn();
const comFoco = (activeElement: unknown) =>
  Object.defineProperty(globalThis, "document", { value: { activeElement }, configurable: true });

beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, "document");
});

it("no navegador, traz à vista o campo em que a pessoa escreve", () => {
  jest.replaceProperty(Platform, "OS", "web");
  comFoco({ scrollIntoView });
  mostrarQuemTemFoco();
  expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest" });
});

it("sem ninguém em foco, ou fora do navegador, não faz nada", () => {
  expect(mostrarQuemTemFoco).not.toThrow();
  jest.replaceProperty(Platform, "OS", "web");
  comFoco(null);
  expect(mostrarQuemTemFoco).not.toThrow();
});
