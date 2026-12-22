import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { getAnimatedStyle } from "react-native-reanimated";
import { cede, largar, puxar, puxarFora } from "./arrastoDeTeste";
import { PainelLateral } from "./PainelLateral";
import { LARGURA_DO_PAINEL, usePainelLateral } from "./usePainelLateral";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

function Tela() {
  const painel = usePainelLateral();
  return (
    <>
      <View testID="aba" {...painel.arrastos.puxador}>
        <Pressable role="button" onPress={painel.abrir}>
          <Text>Abrir</Text>
        </Pressable>
      </View>
      <View testID="superficie" {...painel.arrastos.superficie} />
      <PainelLateral titulo="Opções" painel={painel}>
        <Text>Conteúdo</Text>
        <Pressable role="button" onPress={painel.sumir}>
          <Text>Ir embora</Text>
        </Pressable>
      </PainelLateral>
    </>
  );
}

beforeEach(async () => {
  jest.useFakeTimers();
  await render(<Tela />);
});
afterEach(() => jest.useRealTimers());

const esperar = (ms = 500) => act(() => jest.advanceTimersByTime(ms));
const tocar = (name: string) =>
  userEvent
    .setup({ advanceTimers: jest.advanceTimersByTime })
    .press(screen.getByRole("button", { name }));
const aba = () => screen.getByTestId("aba", { includeHiddenElements: true });
const superficie = () => screen.getByTestId("superficie", { includeHiddenElements: true });
const folha = () => screen.getByTestId("painel-lateral");
const conteudo = () => screen.queryByText("Conteúdo");

const lerEstilo = getAnimatedStyle as unknown as (no: object) => {
  transform: [{ translateX: number }];
};
/** Quanto do painel ainda está fora da tela, em pixels. */
const falta = () => lerEstilo(folha()).transform[0].translateX;

async function abrir() {
  await tocar("Abrir");
  await esperar();
}

it("abre por toque e entra pela direita até o fim", async () => {
  expect(conteudo()).toBeNull();
  await tocar("Abrir");
  expect(conteudo()).toBeOnTheScreen();
  expect(falta()).toBeGreaterThan(0);
  await esperar();
  expect(falta()).toBe(0);
});

it("abre puxando a aba para a esquerda, e acompanha o dedo", async () => {
  await puxar(aba(), -100);
  await esperar(16);
  expect(falta()).toBe(LARGURA_DO_PAINEL - 100);
  await largar(aba());
  await esperar();
  expect(falta()).toBe(0);
});

it("volta a se esconder quando a puxada foi curta", async () => {
  await puxar(aba(), -30);
  await largar(aba());
  await esperar();
  expect(conteudo()).toBeNull();
});

describe("longe da borda, sobre a explicação", () => {
  it("abre puxando para a esquerda, e acompanha o dedo", async () => {
    await puxarFora(superficie(), [-10, 2], [-120, 6]);
    await esperar(16);
    expect(falta()).toBe(LARGURA_DO_PAINEL - 120);
    expect(cede(superficie())).toBe(false);
    await largar(superficie());
    await esperar();
    expect(falta()).toBe(0);
  });

  it("volta a se esconder quando a puxada foi curta", async () => {
    await puxarFora(superficie(), [-10, 0], [-40, 0]);
    await largar(superficie());
    await esperar();
    expect(conteudo()).toBeNull();
  });

  it.each<[string, [number, number][]]>([
    ["o toque parado", []],
    ["o dedo que treme", [[-6, 3]]],
    ["a puxada para a direita", [[90, 0]]],
    [
      "a rolagem que depois entorta",
      [
        [-3, 12],
        [-150, 20],
      ],
    ],
  ])("não abre com %s, e cede o toque", async (_, pontos) => {
    await puxarFora(superficie(), ...pontos);
    expect(cede(superficie())).toBe(true);
    expect(conteudo()).toBeNull();
    await largar(superficie());
    await esperar();
    expect(conteudo()).toBeNull();
  });
});

it("fecha arrastando o painel para a direita, e acompanha o dedo", async () => {
  await abrir();
  await puxar(folha(), 100);
  await esperar(16);
  expect(falta()).toBe(100);
  await largar(folha());
  await esperar();
  expect(conteudo()).toBeNull();
});

it("não deixa o arrasto escolher a opção de onde ele saiu", async () => {
  const toque = () =>
    StyleSheet.flatten(screen.getByTestId("opcoes-do-painel").props.style).pointerEvents;
  await abrir();
  await puxar(folha(), 30);
  expect(toque()).toBe("none");
  await largar(folha());
  expect(toque()).toBe("auto");
});

it("continua aberto quando o arrasto de fechar foi curto", async () => {
  await abrir();
  await puxar(folha(), 30);
  await largar(folha());
  await esperar();
  expect(falta()).toBe(0);
});

it("não passa do fim nem do começo", async () => {
  await puxar(aba(), -900);
  await esperar(16);
  expect(falta()).toBe(0);
});

it.each([
  ["no ✕", () => tocar("Fechar")],
  [
    "no fundo",
    () =>
      fireEvent(
        screen.getByTestId("fora-do-painel", { includeHiddenElements: true }),
        "responderRelease",
      ),
  ],
  ["no Esc ou no voltar do Android", () => fireEvent(screen.getByTestId("janela"), "requestClose")],
])("fecha %s", async (_, fechar) => {
  await abrir();
  await fechar();
  await esperar();
  expect(conteudo()).toBeNull();
});

it("some na hora para quem vai a outra tela", async () => {
  await abrir();
  await tocar("Ir embora");
  expect(conteudo()).toBeNull();
});

it("tem nome para o leitor de tela", async () => {
  await abrir();
  expect(screen.getByLabelText("Opções")).toBeOnTheScreen();
  expect(screen.getByRole("heading", { name: "Opções" })).toBeOnTheScreen();
});
