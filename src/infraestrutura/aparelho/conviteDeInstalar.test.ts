import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { cabeConvidarParaInstalar, dispensarConviteDeInstalar } from "./conviteDeInstalar";

let instalado = false;
beforeEach(async () => {
  // Dispensar com o armazenamento livre esquece o que um teste anterior deixou em memória.
  await dispensarConviteDeInstalar();
  await AsyncStorage.clear();
  instalado = false;
  jest.replaceProperty(Platform, "OS", "web");
  Object.assign(window, { matchMedia: () => ({ matches: instalado }) });
});
afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(navigator, "standalone");
});

it("convida quem abre no navegador, até a pessoa dispensar", async () => {
  expect(await cabeConvidarParaInstalar()).toBe(true);
  await dispensarConviteDeInstalar();
  expect(await cabeConvidarParaInstalar()).toBe(false);
});

it("não convida quem já abre pelo ícone", async () => {
  instalado = true;
  expect(await cabeConvidarParaInstalar()).toBe(false);
});

it("reconhece o app instalado no iPhone, que avisa de outro jeito", async () => {
  Object.assign(navigator, { standalone: true });
  expect(await cabeConvidarParaInstalar()).toBe(false);
});

it("não convida dentro do app nativo", async () => {
  jest.replaceProperty(Platform, "OS", "ios");
  expect(await cabeConvidarParaInstalar()).toBe(false);
});

it("não volta nesta visita quando o aparelho recusa guardar", async () => {
  const bloqueado = new Error("bloqueado");
  jest.spyOn(AsyncStorage, "getItem").mockRejectedValue(bloqueado);
  jest.spyOn(AsyncStorage, "setItem").mockRejectedValue(bloqueado);
  expect(await cabeConvidarParaInstalar()).toBe(true);
  await dispensarConviteDeInstalar();
  expect(await cabeConvidarParaInstalar()).toBe(false);
});
