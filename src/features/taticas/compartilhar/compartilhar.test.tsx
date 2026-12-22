import { act, render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import { lerLink } from "@/dominio/link/link";
import type { Tatica } from "@/dominio/tatica/tatica";
import * as aparelho from "@/infraestrutura/aparelho/compartilhar";
import { TATICA } from "../taticaDeTeste";
import { TelaDaTatica } from "../TelaDaTatica";
import { esperarOPainelOuvir } from "../telaDeTeste";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn(), replace: jest.fn() },
  useCanGoBack: () => true,
  usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@/infraestrutura/aparelho/compartilhar", () => ({
  enderecoCompleto: (caminho: string) => `https://site.exemplo${caminho}`,
  podeEnviar: jest.fn(),
  podeCopiar: jest.fn(),
  enviar: jest.fn(),
  copiar: jest.fn(),
}));
const { podeEnviar, podeCopiar, enviar, copiar } = jest.mocked(aparelho);

const pessoa = userEvent.setup();
const botao = (name: string | RegExp) => screen.queryByRole("button", { name });
const tocar = (name: string | RegExp) => pessoa.press(screen.getByRole("button", { name }));
const ehOLinkDe = (tatica: Tatica) => (endereco: string) =>
  expect(lerLink(endereco.split("#")[1]!)).toEqual({ tatica });

async function abrirFolha(tatica = TATICA, editavel = false) {
  await render(<TelaDaTatica tatica={tatica} editavel={editavel} />);
  await tocar(/^Opções/);
  await esperarOPainelOuvir();
  await tocar(/^Compartilhar/);
}

beforeEach(() => {
  jest.clearAllMocks();
  podeEnviar.mockReturnValue(true);
  podeCopiar.mockReturnValue(true);
});

it.each([
  ["de exemplo", false],
  ["da pessoa", true],
])("da tática %s se manda o link, com ela inteira", async (_, editavel) => {
  enviar.mockResolvedValue(true);
  await abrirFolha(TATICA, editavel);
  expect(screen.queryByLabelText("Opções")).toBeNull();
  expect(screen.getByText("2 variantes, 2 passos")).toBeOnTheScreen();
  expect(screen.getByText(/^Quem abrir o link vê a tática/)).toBeOnTheScreen();
  await tocar("Enviar");
  const [nome, endereco] = enviar.mock.calls[0]!;
  expect(nome).toBe("Paralela");
  ehOLinkDe(TATICA)(endereco);
});

it("copiar confirma no próprio botão", async () => {
  copiar.mockResolvedValue(true);
  await abrirFolha();
  await tocar("Copiar link");
  ehOLinkDe(TATICA)(copiar.mock.calls[0]![0]);
  expect(botao("Link copiado")).toBeOnTheScreen();
  expect(botao("Copiar link")).toBeNull();
});

it("quando o aparelho não deixa copiar, mostra o link para copiar à mão", async () => {
  copiar.mockResolvedValue(false);
  await abrirFolha();
  await tocar("Copiar link");
  expect(screen.getByRole("alert")).toHaveTextContent(/^O aparelho não deixou copiar/);
  ehOLinkDe(TATICA)(screen.getByLabelText(/^Link da tática/).props.value);
  expect(botao("Link copiado")).toBeNull();
});

it("quando o envio não abre, avisa e deixa copiar", async () => {
  enviar.mockResolvedValue(false);
  await abrirFolha();
  await tocar("Enviar");
  expect(screen.getByRole("alert")).toHaveTextContent(/^O envio não abriu/);
  expect(botao("Copiar link")).toBeOnTheScreen();
});

it("o toque repetido em Enviar não abre dois envios nem acusa uma falha", async () => {
  let terminar = (_enviou: boolean) => {};
  enviar.mockReturnValueOnce(new Promise((resolver) => (terminar = resolver)));
  enviar.mockResolvedValueOnce(false);
  await abrirFolha();
  await tocar("Enviar");
  await tocar("Enviar");
  expect(enviar).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("alert")).toBeNull();
  await act(async () => terminar(true));
  await tocar("Enviar");
  expect(enviar).toHaveBeenCalledTimes(2);
});

it("o envio que dá certo apaga o aviso do que falhou, e não desfaz o copiado", async () => {
  enviar.mockResolvedValueOnce(false).mockResolvedValue(true);
  copiar.mockResolvedValue(true);
  await abrirFolha();
  await tocar("Enviar");
  expect(screen.getByRole("alert")).toBeOnTheScreen();
  await tocar("Enviar");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(botao("Copiar link")).toBeOnTheScreen();
  await tocar("Copiar link");
  await tocar("Enviar");
  expect(botao("Link copiado")).toBeOnTheScreen();
});

it("sem a folha do sistema fica só o copiar, e onde ela copia fica só o enviar", async () => {
  podeEnviar.mockReturnValue(false);
  await abrirFolha();
  expect(botao("Enviar")).toBeNull();
  expect(botao("Copiar link")).toBeOnTheScreen();
  await screen.unmount();
  podeEnviar.mockReturnValue(true);
  podeCopiar.mockReturnValue(false);
  await abrirFolha();
  expect(botao("Enviar")).toBeOnTheScreen();
  expect(botao("Copiar link")).toBeNull();
});

it("a que não cabe num link diz isso, em vez de um botão que falha", async () => {
  await abrirFolha({ ...TATICA, texto: "a".repeat(601) });
  expect(screen.getByText("Esta tática não cabe num link")).toBeOnTheScreen();
  expect(botao("Enviar")).toBeNull();
  expect(botao("Copiar link")).toBeNull();
});

it("o painel fecha e a folha também", async () => {
  await abrirFolha();
  await tocar("Fechar");
  expect(screen.queryByText("Copiar link")).toBeNull();
  expect(router.push).not.toHaveBeenCalled();
});
