import AsyncStorage from "@react-native-async-storage/async-storage";
import { screen } from "@testing-library/react-native";
import {
  abrir,
  abrirTreino,
  apertar,
  irParaTreinar,
  opcao,
  respirar,
  responder,
  seguir,
  tocar,
  tocarNaQuadra,
  verAnimacao,
} from "./telaDeTeste";

jest.mock("expo-router", () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

describe("Treinar", () => {
  it("mostra a distância do combinado e o que acontece no passo", async () => {
    await abrirTreino();
    expect(screen.getByText("Para onde você vai agora?")).toBeOnTheScreen();
    await responder(5.6, 10);
    expect(screen.getByText("Certo, a 1,6 m do combinado")).toBeOnTheScreen();
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
  });

  it("avisa quando o toque foi longe", async () => {
    await abrirTreino();
    await responder(9, 10);
    expect(screen.getByText("Longe, a 5,0 m do combinado")).toBeOnTheScreen();
  });

  it("aceita ficar parado como resposta", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await responder(4, 10);
    expect(screen.getByText("Certo, você fica parado")).toBeOnTheScreen();
  });

  it("mostra as setas só depois de pedir para ver o movimento", async () => {
    await abrirTreino();
    await responder(9, 10);
    const antes = setas();
    await tocar("Ver o movimento");
    expect(setas()).toBeGreaterThan(antes);
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
  });

  it("conta os acertos no fim e deixa treinar de novo", async () => {
    await abrirTreino();
    await responder(9, 10);
    await seguir();
    await responder(4, 10);
    await seguir("Ver resultado");
    expect(screen.getByText("Você acertou 1 de 2")).toBeOnTheScreen();
    expect(screen.queryByTestId("area-de-toque")).not.toBeOnTheScreen();
    await tocar("Treinar de novo");
    expect(screen.getByText("Para onde você vai agora?")).toBeOnTheScreen();
    expect(screen.getByRole("img", { name: "Passo 0 de 2" })).toBeOnTheScreen();
  });

  it("não conta duas vezes o mesmo passo", async () => {
    await abrirTreino();
    await responder(4, 10);
    expect(screen.queryByTestId("area-de-toque")).not.toBeOnTheScreen();
  });

  it("treina a variante escolhida em Aprender", async () => {
    await abrir();
    await apertar(opcao("Passa"));
    await irParaTreinar();
    await responder(4, 14);
    expect(screen.getByText("E passa para P.")).toBeOnTheScreen();
  });

  it("recomeça quando a pessoa troca de posição", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await apertar(opcao("Pivô"));
    expect(screen.getByRole("img", { name: "Passo 0 de 2" })).toBeOnTheScreen();
    await responder(10, 5);
    expect(screen.getByText("Certo, você fica parado")).toBeOnTheScreen();
  });

  it("mostra sempre o movimento do passo respondido, também no segundo pedido", async () => {
    await abrirTreino();
    await responder(4, 10);
    await tocar("Ver o movimento");
    const primeira = caminhos();
    await verAnimacao();
    await tocar("Ver o movimento");
    expect(caminhos()).toEqual(primeira);
    expect(pecaE()).not.toHaveAnimatedStyle(emMetros(4, 10));
    await verAnimacao();
    expect(pecaE()).toHaveAnimatedStyle(emMetros(4, 10));
  });

  it("anima de novo o último passo", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await responder(4, 10);
    const antes = setas();
    await tocar("Ver o movimento");
    const primeira = caminhos();
    await verAnimacao();
    await tocar("Ver o movimento");
    expect(caminhos()).toEqual(primeira);
    expect(setas()).toBeGreaterThan(antes);
  });

  it("leva as peças ao fim do passo ao continuar, mesmo sem ver o movimento", async () => {
    await abrirTreino();
    await responder(9, 10);
    expect(pecaE()).toHaveAnimatedStyle(emMetros(4, 14));
    await seguir();
    expect(pecaE()).toHaveAnimatedStyle(emMetros(4, 10));
  });

  it("mostra na quadra o ponto combinado, ligado ao toque", async () => {
    await abrirTreino();
    await responder(9, 10);
    const combinado = screen.container
      .queryAll((no) => no.type === "RNSVGGroup")
      .filter((no) => no.props.matrix?.slice(4).join() === "4,10");
    expect(combinado).toHaveLength(1);
    expect(caminhos().some((d) => /^M9 (10|9\.9+\d*)L4 10$/.test(d))).toBe(true);
  });

  it("não troca de posição quando o toque em Continuar sai duplo", async () => {
    await abrirTreino();
    await responder(4, 10);
    await tocar("Continuar");
    await apertar(opcao("Pivô"));
    expect(opcao("Ala esquerda")).toBeChecked();
    expect(screen.getByRole("img", { name: "Passo 1 de 2" })).toBeOnTheScreen();
    expect(await AsyncStorage.getItem("prancheta:posicao")).toBeNull();
  });

  it("não recomeça quando o toque em Ver resultado sai duplo", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await responder(4, 10);
    await tocar("Ver resultado");
    await tocar("Treinar de novo");
    expect(screen.getByText("Você acertou 2 de 2")).toBeOnTheScreen();
    await respirar();
    await tocar("Treinar de novo");
    expect(screen.getByText("Para onde você vai agora?")).toBeOnTheScreen();
  });

  it("segue de onde estava quando a pessoa toca na posição que já é a dela", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await apertar(opcao("Ala esquerda"));
    expect(screen.getByRole("img", { name: "Passo 1 de 2" })).toBeOnTheScreen();
  });

  it("não conta como resposta quando o dedo arrasta", async () => {
    await abrirTreino();
    await tocarNaQuadra(4, 10, 40);
    expect(screen.getByText("Para onde você vai agora?")).toBeOnTheScreen();
    await tocarNaQuadra(4, 10, 3);
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
  });

  it("põe a pergunta no segundo nível de título, abaixo do nome da tática", async () => {
    await abrirTreino();
    expect(screen.getByRole("heading", { name: "Para onde você vai agora?" })).toHaveProp(
      "aria-level",
      2,
    );
  });
});

const setas = () => screen.container.queryAll((no) => no.type === "RNSVGLinearGradient").length;

/** Todo traço que a tela desenha agora, setas e marcas incluídas. */
const caminhos = (): string[] =>
  screen.container.queryAll((no) => no.type === "RNSVGPath").map((no) => no.props.d);

const pecaE = () =>
  screen.container
    .queryAll(
      (no) =>
        no.type === "View" &&
        no
          .queryAll((filho) => filho.type === "RNSVGTSpan")
          .map((letra) => letra.props.content)
          .join("") === "E",
    )
    .at(-1);

/** Onde fica o quadro de 3,2 m da peça, com a quadra a 10 px por metro. */
const emMetros = (x: number, y: number) => ({
  transform: [{ translateX: (x + 1.2 - 1.6) * 10 }, { translateY: (y + 2 - 1.6) * 10 }],
});
