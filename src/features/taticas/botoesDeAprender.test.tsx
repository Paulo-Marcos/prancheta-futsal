import AsyncStorage from "@react-native-async-storage/async-storage";
import { screen } from "@testing-library/react-native";
import { TRACOS } from "@/compartilhado/controles/Icone";
import { alturas } from "@/compartilhado/tema/tema";
import { abrir, botao, respirar, tocar } from "./telaDeTeste";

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
afterEach(() => jest.useRealTimers());

type No = ReturnType<typeof botao>;
/** O que se vê num botão, na ordem: o traço de cada ícone e o texto. */
const verNo = (no: No): string[] =>
  no
    .queryAll(({ type }) => type === "RNSVGPath" || type === "Text")
    .map((parte) => (parte.type === "Text" ? parte.children.join("") : parte.props.d));

/** Os botões da linha, da esquerda para a direita. */
const linha = () => botao("Voltar um passo").parent!.children.map((no) => verNo(no as No));

const VOLTAR = [TRACOS.volta];
const VER_TUDO = [TRACOS.reproduzir, "Ver tudo"];

describe("a linha de botões de Aprender", () => {
  it("põe avançar no lugar mais à direita, com a seta depois do nome", async () => {
    await abrir();
    expect(linha()).toEqual([VOLTAR, VER_TUDO, ["Primeiro passo", TRACOS.avanca]]);
    await tocar("Primeiro passo");
    expect(linha()).toEqual([VOLTAR, VER_TUDO, ["Próximo passo", TRACOS.avanca]]);
  });

  it("no fim chama para treinar, sem seta: dali não se avança", async () => {
    await abrir();
    await tocar("Ir para o passo 2");
    expect(linha()).toEqual([VOLTAR, VER_TUDO, ["Agora treine"]]);
    await respirar();
    await tocar("Agora treine");
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
  });

  it("“Ver tudo” se lê, e não muda a largura dos vizinhos", async () => {
    await abrir();
    expect(botao("Ver tudo")).toHaveStyle({ width: 102, minHeight: alturas.botao });
    expect(botao("Primeiro passo")).toHaveStyle({ flex: 1 });
  });
});
