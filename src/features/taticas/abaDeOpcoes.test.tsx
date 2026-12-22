import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { TRACOS } from "@/compartilhado/controles/Icone";
import { cores } from "@/compartilhado/tema/tema";
import { TelaRecebida } from "./compartilhar/TelaRecebida";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";
import { abrir, abrirTreino, medirQuadra, respirar, tocar } from "./telaDeTeste";
import { ESPACO_DA_ABA } from "./Opcoes";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn(), canGoBack: () => true },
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
afterEach(() => jest.useRealTimers());

const aba = () => screen.getByRole("button", { name: /^Opções/ });
const tracos = () =>
  aba()
    .queryAll(({ type }) => type === "RNSVGPath")
    .map(({ props }) => props.d as string);

/** Diz o que é, com ícone, letra e palavra, e sem a seta que se confundia com avançar. */
function conferirAba() {
  expect(within(aba()).getByText("Opções")).toHaveStyle({ color: cores.cartao });
  const letra = within(aba()).getByText("E");
  expect(letra).toBeOnTheScreen();
  expect(letra.parent).toHaveStyle({ borderColor: cores.cartao, backgroundColor: cores.voce });
  expect(tracos()).toEqual([TRACOS.filtro]);
  expect(aba()).toHaveStyle({ backgroundColor: cores.marinho, width: 72, minHeight: 64 });
  expect(aba()).toHaveAccessibleName("Opções. Você é E, ala esquerda");
}

it("em Aprender, no início e num passo", async () => {
  await abrir();
  conferirAba();
  await tocar("Ir para o passo 1");
  conferirAba();
});

it("em Treinar e no resultado", async () => {
  await abrirTreino();
  conferirAba();
  for (const seguir of ["Continuar", "Ver resultado"]) {
    await tocar("Fico parado");
    await respirar();
    await tocar(seguir);
    await respirar();
  }
  expect(screen.getByText(/^Você acertou/)).toBeOnTheScreen();
  conferirAba();
  // O lugar é mais baixo do que ela: centrada, não encosta nos cartões de baixo.
  expect(screen.getByTestId("aba-de-opcoes").parent).toHaveStyle({ alignSelf: "center" });
});

it("na tática recebida", async () => {
  await render(<TelaRecebida tatica={TATICA} aoGuardar={jest.fn()} />);
  await medirQuadra();
  conferirAba();
});

it("enquanto o app lê qual é a posição, a palavra já está lá", async () => {
  jest.mocked(AsyncStorage.getItem).mockReturnValueOnce(new Promise(() => undefined));
  await render(<TelaDaTatica tatica={TATICA} />);
  expect(aba()).toHaveAccessibleName("Opções");
  expect(within(aba()).getByText("Opções")).toBeOnTheScreen();
  expect(within(aba()).queryByText("E")).toBeNull();
});

it("o texto se mede na largura que a aba deixa", async () => {
  await abrir();
  const medidor = screen.getByTestId("medidor-de-textos", { includeHiddenElements: true });
  // 72 da aba e 8 de respiro, menos os 20 do painel por onde ela passa até a borda.
  expect(ESPACO_DA_ABA).toBe(60);
  expect(StyleSheet.flatten(medidor.props.style).right).toBe(20 + 60);
});

it("em 360 px, “Você corre e bloqueia” cabe ao lado do passo, com sobra", async () => {
  await abrir();
  await tocar("Ir para o passo 1");
  const acao = screen.getByText(/^Você /).parent!;
  const { columnGap } = StyleSheet.flatten(acao.parent!.props.style);
  const { gap } = StyleSheet.flatten(acao.props.style);
  const { width: ponto } = StyleSheet.flatten((acao.children[0] as typeof acao).props.style);
  // As larguras das duas frases em Archivo 700 de 14 px, medidas no Chromium.
  const pedido = 83.3 + columnGap + ponto + gap + 143.3;
  expect(360 - 20 - 20 - ESPACO_DA_ABA - pedido).toBeGreaterThan(8);
});

it("sem passos, a aba de Treinar fica na altura da de Aprender", async () => {
  const [principal] = TATICA.variantes;
  const vazia = { ...principal, desenho: { ...principal.desenho, passos: [] } };
  await abrir({ ...TATICA, variantes: [vazia] });
  await tocar("Treinar");
  expect(screen.getByText("Ainda não há o que treinar")).toBeOnTheScreen();
  expect(screen.getByTestId("aba-de-opcoes").parent).not.toHaveStyle({ alignSelf: "center" });
});

it("a letra diminui antes de o texto passar de três linhas", async () => {
  const [principal] = TATICA.variantes;
  const letraDe = async (tamanho: number) => {
    const quandoUsar = "D cobra forte para E no canto baixo, e a equipe toda corre. ".repeat(2);
    const texto = quandoUsar.slice(0, tamanho - 1) + ".";
    await abrir({ ...TATICA, variantes: [{ ...principal, quandoUsar: texto }] });
    const { fontSize } = StyleSheet.flatten(screen.getByText(texto).props.style);
    await screen.unmount();
    return fontSize;
  };
  expect(await letraDe(85)).toBe(17);
  expect(await letraDe(86)).toBe(15);
});
