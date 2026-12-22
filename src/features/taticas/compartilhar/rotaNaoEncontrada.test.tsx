import { render, screen } from "@testing-library/react-native";
import { Redirect } from "expo-router";
import type { ReactElement } from "react";
import { escreverLink } from "@/dominio/link/link";
import RotaNaoEncontrada from "../../../../app/+not-found";
import { TATICA } from "../taticaDeTeste";

let mockCaminho = "";
jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  Redirect: jest.fn(() => null),
  router: { replace: jest.fn() },
  usePathname: () => mockCaminho,
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
const LINK = escreverLink(TATICA);

async function abrir(caminho: string) {
  mockCaminho = caminho;
  await render(<RotaNaoEncontrada />);
}
beforeEach(() => jest.clearAllMocks());

it.each(["%23", "#"])("abre a tática do link que chegou com %s no caminho", async (sinal) => {
  await abrir(LINK.replace("#", sinal));
  expect(jest.mocked(Redirect).mock.calls[0]![0]).toEqual({ href: LINK });
});

it("o link que chegou assim e ainda cortado diz isso", async () => {
  await abrir(LINK.replace("#", "%23").slice(0, -9));
  expect(screen.getByText("O link veio incompleto")).toBeOnTheScreen();
});

it("outro endereço continua não encontrado", async () => {
  await abrir("/jogadas/1");
  expect(screen.getByText("Esta tática não está aqui")).toBeOnTheScreen();
  expect(Redirect).not.toHaveBeenCalled();
});

it("a página exportada, igual para todo endereço, não afirma nada sobre o link", () => {
  const { renderToString } = jest.requireActual<{ renderToString: (tela: ReactElement) => string }>(
    "react-dom/server",
  );
  mockCaminho = LINK.replace("#", "%23");
  expect(renderToString(<RotaNaoEncontrada />)).toContain("Esta tática não está aqui");
  expect(Redirect).not.toHaveBeenCalled();
});
