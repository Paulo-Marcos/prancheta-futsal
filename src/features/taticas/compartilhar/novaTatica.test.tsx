import { act, render, screen, userEvent } from "@testing-library/react-native";
import { TextInput } from "react-native";
import { router } from "expo-router";
import { emoldurar, escreverLink, lerLink, VERSAO_DO_LINK } from "@/dominio/link/link";
import { TATICA } from "../taticaDeTeste";
import { TelaDeTaticas } from "../TelaDeTaticas";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn() },
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const pessoa = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
/** Mais do que dura um toque duplo. */
const respirar = () => act(() => jest.advanceTimersByTime(500));
const tocar = (name: string | RegExp) => pessoa.press(screen.getByRole("button", { name }));
const LINK = `https://site.exemplo${escreverLink(TATICA)}`;

async function abrirFolha() {
  await render(<TelaDeTaticas taticas={[TATICA]} />);
  await tocar("Criar tática");
  await tocar(/^Abrir link recebido/);
}

async function colar(mensagem: string) {
  await abrirFolha();
  await respirar();
  const campo = screen.getByLabelText("Link da tática");
  if (mensagem) await pessoa.paste(campo, mensagem);
  await tocar("Abrir");
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

it.each([
  ["o link", LINK],
  ["a mensagem inteira", `Oi! Segue a tática de hoje: ${LINK}\nAbraço.`],
])("colar %s abre a tática recebida", async (_, mensagem) => {
  await colar(mensagem);
  const destino = jest.mocked(router.push).mock.calls[0]![0] as string;
  expect(destino).toMatch(/^\/recebida#/);
  expect(lerLink(destino.split("#")[1]!)).toEqual({ tatica: TATICA });
  expect(screen.queryByLabelText("Link da tática")).toBeNull();
});

it.each([
  ["nada", "", /^Aqui não tem uma tática/],
  ["mensagem sem link", "bom treino!", /^Aqui não tem uma tática/],
  ["link cortado", LINK.slice(0, -20), /^O link veio incompleto/],
  [
    "link mudado",
    LINK.replace(/.$/, (fim) => (fim === "a" ? "b" : "a")),
    /^O link chegou diferente/,
  ],
  [
    "link de app mais novo",
    `https://site.exemplo/recebida#${emoldurar(VERSAO_DO_LINK + 1, "abc")}`,
    /mais antigo que o link.*Atualize/,
  ],
])("colar %s explica no campo e não sai do lugar", async (_, mensagem, recado) => {
  await colar(mensagem);
  expect(screen.getByRole("alert")).toHaveTextContent(recado);
  expect(router.push).not.toHaveBeenCalled();
});

it("mexer no campo tira o erro", async () => {
  await colar("nada");
  await pessoa.type(screen.getByLabelText(/^Link da tática/), "x");
  expect(screen.queryByRole("alert")).toBeNull();
});

it("abre com o foco no campo, que é onde se cola", async () => {
  const focar = jest.mocked(TextInput.prototype.focus);
  await abrirFolha();
  expect(focar).toHaveBeenCalledTimes(1);
});

it("o segundo toque de quem abriu a folha não reclama do campo vazio", async () => {
  await abrirFolha();
  await tocar("Abrir");
  expect(screen.queryByRole("alert")).toBeNull();
  await respirar();
  await tocar("Abrir");
  expect(screen.getByRole("alert")).toBeOnTheScreen();
});
