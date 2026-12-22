import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";
import {
  abrir,
  apertar,
  botao,
  emFoco,
  esperar,
  lugarDaPecaE,
  medirConteudo,
  opcao,
  tocar,
  verAnimacao,
} from "./telaDeTeste";
import { DURACAO_DO_DESLIZE, DURACAO_DO_PASSO, PAUSA_ENTRE_PASSOS } from "./useReproducao";

jest.mock("expo-router", () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

describe("Aprender", () => {
  it("abre pausada, na posição inicial", async () => {
    await abrir();
    await act(() => jest.advanceTimersByTime(10_000));
    expect(screen.getByText("Posição inicial")).toBeOnTheScreen();
    expect(botao("Voltar um passo")).toBeDisabled();
  });

  it("avança e volta por toque, até o fim, e recomeça", async () => {
    await abrir();
    await tocar("Próximo passo");
    expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
    await tocar("Próximo passo");
    expect(screen.getByText("E chuta.")).toBeOnTheScreen();
    await tocar("Voltar um passo");
    expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
    await tocar("Próximo passo");
    await tocar("Ver de novo");
    expect(screen.getByText("Posição inicial")).toBeOnTheScreen();
  });

  it("passa o foco a Próximo passo ao chegar no início, onde Voltar se apaga", async () => {
    await abrir();
    await tocar("Ir para o passo 2");
    jest.clearAllMocks();
    await tocar("Voltar um passo");
    expect(emFoco()).toBeNull();
    await tocar("Voltar um passo");
    expect(emFoco()).toBe("Próximo passo");
  });

  it("desliza as peças ao voltar, ao ver de novo e pela barra, sem pular", async () => {
    await abrir();
    const [inicio, fim] = [lugarDaPecaE().y, lugarDaPecaE().y - 4];
    const deslizaAte = async (nome: string, y: number, meio = DURACAO_DO_DESLIZE / 2) => {
      await fireEvent.press(botao(nome));
      await esperar(meio);
      expect(lugarDaPecaE().y).toBeGreaterThan(fim);
      expect(lugarDaPecaE().y).toBeLessThan(inicio);
      await verAnimacao();
      expect(lugarDaPecaE().y).toBeCloseTo(y);
    };
    await deslizaAte("Ir para o passo 1", fim);
    await deslizaAte("Voltar um passo", inicio);
    await tocar("Ir para o passo 2");
    await verAnimacao();
    // No segundo passo a peça está parada: só no fim da volta ela refaz o primeiro.
    await deslizaAte("Ver de novo", inicio, DURACAO_DO_DESLIZE);
  });

  it("leva direto ao passo pela barra", async () => {
    await abrir();
    await tocar("Ir para o passo 2");
    expect(screen.getByText("Passo 2 de 2")).toBeOnTheScreen();
  });

  it("reproduz tudo, passo por passo, a partir do início", async () => {
    await abrir();
    await tocar("Ir para o passo 2");
    await tocar("Reproduzir tudo");
    const volta = DURACAO_DO_DESLIZE * Math.SQRT2;
    expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTime(volta + DURACAO_DO_PASSO + PAUSA_ENTRE_PASSOS));
    expect(screen.getByText("Passo 2 de 2")).toBeOnTheScreen();
  });

  it("para a reprodução quando a pessoa escolhe um passo", async () => {
    await abrir();
    await tocar("Reproduzir tudo");
    await tocar("Voltar um passo");
    await act(() => jest.advanceTimersByTime(10_000));
    expect(screen.getByText("Posição inicial")).toBeOnTheScreen();
  });

  it("troca de variante, diz quando usar e volta ao início", async () => {
    await abrir();
    expect(screen.getByText("Use quando o gol está aberto.")).toBeOnTheScreen();
    await tocar("Próximo passo");
    await apertar(opcao("Passa"));
    expect(opcao("Passa")).toBeChecked();
    expect(screen.getByText("Use quando o goleiro sai.")).toBeOnTheScreen();
    expect(screen.getByText("Posição inicial")).toBeOnTheScreen();
  });

  it("não oferece escolha quando só há uma variante", async () => {
    await render(<TelaDaTatica tatica={{ ...TATICA, variantes: [TATICA.variantes[0]] }} />);
    expect(screen.queryByRole("radio", { name: "Chuta" })).not.toBeOnTheScreen();
    expect(screen.getByText("Use quando o gol está aberto.")).toBeOnTheScreen();
  });

  it("encolhe a quadra em celular baixo, para os botões ficarem à vista", async () => {
    await abrir();
    await medirConteudo(360, 524);
    const { maxWidth } = StyleSheet.flatten(screen.getByTestId("quadra").props.style);
    expect(Math.round(maxWidth)).toBe(296);
  });

  it("descreve o passo no rótulo da quadra", async () => {
    await abrir();
    await tocar("Próximo passo");
    expect(
      screen.getByRole("img", { name: "Paralela, passo 1 de 2. E conduz." }),
    ).toBeOnTheScreen();
  });
});

describe("Aprender e Treinar", () => {
  const aba = (name: string) => screen.getByRole("tab", { name });

  it.each([
    ["ArrowRight", "Aprender"],
    ["ArrowLeft", "Aprender"],
    [" ", "Treinar"],
  ])("a tecla %j em %s abre Treinar", async (key, onde) => {
    await abrir();
    await fireEvent(aba(onde), "keyDown", { nativeEvent: { key }, preventDefault: jest.fn() });
    expect(aba("Treinar")).toBeSelected();
    expect(screen.getByText("Para onde você vai agora?")).toBeOnTheScreen();
  });
});

describe("Eu sou", () => {
  it("lembra a posição escolhida quando a pessoa volta", async () => {
    await abrir();
    await apertar(opcao("Pivô"));
    expect(opcao("Pivô")).toBeChecked();
    await screen.unmount();
    await abrir();
    expect(opcao("Pivô")).toBeChecked();
    expect(opcao("Ala esquerda")).not.toBeChecked();
  });
});
