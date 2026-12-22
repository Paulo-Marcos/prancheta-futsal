import AsyncStorage from "@react-native-async-storage/async-storage";
import { screen, within } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";
import { TATICA } from "./taticaDeTeste";
import { abrir, abrirOpcoes, botao } from "./telaDeTeste";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn() },
  useCanGoBack: () => true,
  usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const nomes = () =>
  within(screen.getByTestId("acoes-da-tatica"))
    .getAllByRole("button")
    .map((acao) => within(acao).getByText(/./).children.join(""));

it.each([
  ["de exemplo", false, ["Compartilhar", "Editar cópia"]],
  ["da pessoa", true, ["Compartilhar", "Editar", "Detalhes"]],
])(
  "na tática %s, as ações são botões com ícone e nome, sem explicação",
  async (_, minha, quais) => {
    await abrir(TATICA, minha);
    await abrirOpcoes();
    expect(nomes()).toEqual(quais);
    for (const nome of quais) {
      expect(botao(nome).queryAll(({ type }) => type === "RNSVGPath")).toHaveLength(1);
      expect(StyleSheet.flatten(botao(nome).props.style).minHeight).toBeGreaterThanOrEqual(44);
    }
    expect(screen.queryByText("Manda a tática por link")).toBeNull();
  },
);

it("em tela baixa o painel aperta os espaços, para caber sem rolar", async () => {
  const espaco = () =>
    StyleSheet.flatten(screen.getByTestId("opcoes-do-painel").props.contentContainerStyle).gap;
  await abrir();
  await abrirOpcoes();
  expect(espaco()).toBe(14);
  await screen.unmount();
  const medida = { width: 360, height: 560, scale: 1, fontScale: 1 };
  jest.spyOn(Dimensions, "get").mockReturnValue(medida);
  await abrir();
  await abrirOpcoes();
  expect(espaco()).toBe(10);
});
