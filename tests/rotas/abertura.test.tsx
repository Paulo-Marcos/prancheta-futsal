import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderRouter, screen } from "expo-router/testing-library";
import type { ReactElement } from "react";
import {
  ESCONDER_ARQUIVADAS,
  mostrarOsCartoes,
} from "@/infraestrutura/aparelho/arquivadasNaAbertura";
import { PREPARAR_O_TUTORIAL } from "@/infraestrutura/aparelho/tutorial";
import Casca from "../../app/+html";

/** A arquivada fica escondida desde o primeiro desenho da página até a lista ler o aparelho. */

jest.mock("@/infraestrutura/aparelho/arquivadasNaAbertura", () => ({
  ...jest.requireActual("@/infraestrutura/aparelho/arquivadasNaAbertura"),
  mostrarOsCartoes: jest.fn(),
}));
jest.mock("expo-router/html", () => ({
  ScrollViewStyleReset: () => null,
  useServerDocumentContext: () => ({}),
}));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

it("a página exportada esconde as arquivadas e acerta o cartão do tutorial no head, antes de haver o que desenhar", () => {
  const { renderToString } = jest.requireActual<{ renderToString: (tela: ReactElement) => string }>(
    "react-dom/server",
  );
  const pagina = renderToString(<Casca>cartões</Casca>);
  const cabeca = pagina.slice(0, pagina.indexOf("</head>"));
  expect(cabeca).toContain(`<script>${ESCONDER_ARQUIVADAS}</script>`);
  expect(cabeca).toContain(`<script>${PREPARAR_O_TUTORIAL}</script>`);
});

it("a lista devolve os cartões depois de ler o aparelho, e não antes", async () => {
  let responder = () => {};
  const ler = jest.mocked(AsyncStorage.getAllKeys).getMockImplementation()!;
  const espera = new Promise<void>((pronto) => (responder = pronto));
  jest.mocked(AsyncStorage.getAllKeys).mockImplementation(async () => {
    await espera;
    return ler();
  });
  await renderRouter("./app", { initialUrl: "/" });
  expect(screen.getByText("Diagonal")).toBeOnTheScreen();
  expect(mostrarOsCartoes).not.toHaveBeenCalled();
  await act(async () => responder());
  jest.mocked(AsyncStorage.getAllKeys).mockImplementation(ler);
  expect(mostrarOsCartoes).toHaveBeenCalled();
});

it("se o aparelho não deixa ler, devolve do mesmo jeito", async () => {
  const ler = jest.mocked(AsyncStorage.getAllKeys).getMockImplementation()!;
  jest.mocked(AsyncStorage.getAllKeys).mockRejectedValue(new Error("bloqueado"));
  await renderRouter("./app", { initialUrl: "/" });
  await act(async () => {});
  jest.mocked(AsyncStorage.getAllKeys).mockImplementation(ler);
  expect(mostrarOsCartoes).toHaveBeenCalled();
});
