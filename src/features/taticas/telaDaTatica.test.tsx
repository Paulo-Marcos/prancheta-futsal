import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";
import { DURACAO_DO_PASSO, PAUSA_ENTRE_PASSOS } from "./useReproducao";

jest.mock("expo-router", () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

let user: ReturnType<typeof userEvent.setup>;
beforeEach(async () => {
  jest.useFakeTimers();
  user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

const botao = (name: string) => screen.getByRole("button", { name });
const tocar = (name: string) => user.press(botao(name));
const opcao = (name: string) => screen.getByRole("radio", { name });

async function abrir() {
  await render(<TelaDaTatica tatica={TATICA} />);
  // 22,4 m de quadra em 224 px: 10 px por metro.
  await medirQuadra();
}
async function medirQuadra() {
  await fireEvent(screen.getByTestId("quadra"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 224, height: 236 } },
  });
}
async function abrirTreino() {
  await abrir();
  await user.press(screen.getByRole("tab", { name: "Treinar" }));
  await medirQuadra();
}
const tocarNaQuadra = (x: number, y: number) =>
  fireEvent(screen.getByTestId("area-de-toque"), "responderRelease", {
    nativeEvent: { locationX: (x + 1.2) * 10, locationY: (y + 2) * 10 },
  });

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

  it("leva direto ao passo pela barra", async () => {
    await abrir();
    await tocar("Ir para o passo 2");
    expect(screen.getByText("Passo 2 de 2")).toBeOnTheScreen();
  });

  it("reproduz tudo, passo por passo, a partir do início", async () => {
    await abrir();
    await tocar("Ir para o passo 2");
    await tocar("Reproduzir tudo");
    expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTime(DURACAO_DO_PASSO + PAUSA_ENTRE_PASSOS));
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
    await user.press(opcao("Passa"));
    expect(opcao("Passa")).toBeChecked();
    expect(screen.getByText("Use quando o goleiro sai.")).toBeOnTheScreen();
    expect(screen.getByText("Posição inicial")).toBeOnTheScreen();
  });

  it("não oferece escolha quando só há uma variante", async () => {
    await render(<TelaDaTatica tatica={{ ...TATICA, variantes: [TATICA.variantes[0]] }} />);
    expect(screen.queryByRole("radio", { name: "Chuta" })).not.toBeOnTheScreen();
    expect(screen.getByText("Use quando o gol está aberto.")).toBeOnTheScreen();
  });

  it("descreve o passo no rótulo da quadra", async () => {
    await abrir();
    await tocar("Próximo passo");
    expect(
      screen.getByRole("img", { name: "Paralela, passo 1 de 2. E conduz." }),
    ).toBeOnTheScreen();
  });
});

describe("Eu sou", () => {
  it("lembra a posição escolhida quando a pessoa volta", async () => {
    await abrir();
    await user.press(opcao("Pivô"));
    expect(opcao("Pivô")).toBeChecked();
    await screen.unmount();
    await abrir();
    expect(opcao("Pivô")).toBeChecked();
    expect(opcao("Ala esquerda")).not.toBeChecked();
  });
});

describe("Treinar", () => {
  it("mostra a distância do combinado e o que acontece no passo", async () => {
    await abrirTreino();
    expect(screen.getByText("Para onde você vai agora?")).toBeOnTheScreen();
    await tocarNaQuadra(5.6, 10);
    expect(screen.getByText("Certo, a 1,6 m do combinado")).toBeOnTheScreen();
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
  });

  it("avisa quando o toque foi longe", async () => {
    await abrirTreino();
    await tocarNaQuadra(9, 10);
    expect(screen.getByText("Longe, a 5,0 m do combinado")).toBeOnTheScreen();
  });

  it("aceita ficar parado como resposta", async () => {
    await abrirTreino();
    await tocarNaQuadra(4, 10);
    await tocar("Continuar");
    await tocarNaQuadra(4, 10);
    expect(screen.getByText("Certo, você fica parado")).toBeOnTheScreen();
  });

  it("mostra as setas só depois de pedir para ver o movimento", async () => {
    await abrirTreino();
    await tocarNaQuadra(9, 10);
    const antes = setas();
    await tocar("Ver o movimento");
    expect(setas()).toBeGreaterThan(antes);
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
  });

  it("conta os acertos no fim e deixa treinar de novo", async () => {
    await abrirTreino();
    await tocarNaQuadra(9, 10);
    await tocar("Continuar");
    await tocarNaQuadra(4, 10);
    await tocar("Ver resultado");
    expect(screen.getByText("Você acertou 1 de 2")).toBeOnTheScreen();
    expect(screen.queryByTestId("area-de-toque")).not.toBeOnTheScreen();
    await tocar("Treinar de novo");
    expect(screen.getByText("Para onde você vai agora?")).toBeOnTheScreen();
    expect(screen.getByRole("img", { name: "Passo 0 de 2" })).toBeOnTheScreen();
  });

  it("não conta duas vezes o mesmo passo", async () => {
    await abrirTreino();
    await tocarNaQuadra(4, 10);
    expect(screen.queryByTestId("area-de-toque")).not.toBeOnTheScreen();
  });

  it("treina a variante escolhida em Aprender", async () => {
    await abrir();
    await user.press(opcao("Passa"));
    await user.press(screen.getByRole("tab", { name: "Treinar" }));
    await medirQuadra();
    await tocarNaQuadra(4, 14);
    expect(screen.getByText("E passa para P.")).toBeOnTheScreen();
  });

  it("recomeça quando a pessoa troca de posição", async () => {
    await abrirTreino();
    await tocarNaQuadra(4, 10);
    await tocar("Continuar");
    await user.press(opcao("Pivô"));
    expect(screen.getByRole("img", { name: "Passo 0 de 2" })).toBeOnTheScreen();
    await tocarNaQuadra(10, 5);
    expect(screen.getByText("Certo, você fica parado")).toBeOnTheScreen();
  });
});

const setas = () => screen.container.queryAll((no) => no.type === "RNSVGLinearGradient").length;
