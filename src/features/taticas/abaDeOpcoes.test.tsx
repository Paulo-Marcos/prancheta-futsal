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
  expect(within(aba()).getByText("E")).toBeOnTheScreen();
  expect(tracos()).toEqual([TRACOS.filtro]);
  expect(aba()).toHaveStyle({ backgroundColor: cores.marinho, width: 76, minHeight: 64 });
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
  // 76 da aba e 12 de respiro, menos os 20 do painel por onde ela passa até a borda.
  expect(ESPACO_DA_ABA).toBe(68);
  expect(StyleSheet.flatten(medidor.props.style).right).toBe(20 + 68);
});

/** Na largura que sobra em 360 px, 89 letras já dariam quatro linhas das grandes. */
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
  expect(await letraDe(89)).toBe(15);
});
