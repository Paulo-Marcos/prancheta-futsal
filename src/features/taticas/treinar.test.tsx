import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import {
  abrir,
  abrirOpcoes,
  abrirTreino,
  apertar,
  botao,
  emFoco,
  emMetros,
  escolher,
  esperar,
  irParaTreinar,
  lugarDaPecaE,
  medirQuadra,
  opcao,
  pecaE,
  respirar,
  responder,
  seguir,
  teclar,
  tocar,
  tocarNaQuadra,
  verAnimacao,
} from "./telaDeTeste";
import { DURACAO_DO_DESLIZE } from "./useReproducao";

jest.mock("expo-router", () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(async () => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

describe("Treinar", () => {
  it("mostra a distância do combinado e o que acontece no passo", async () => {
    await abrirTreino();
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
    await responder(5.6, 10);
    expect(screen.getByText("Certo, a 1,6 m do combinado")).toBeOnTheScreen();
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
  });

  it("avisa quando o toque foi longe", async () => {
    await abrirTreino();
    await responder(9, 10);
    expect(screen.getByText("A 5 m do combinado")).toBeOnTheScreen();
  });

  it("aceita ficar parado como resposta", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await responder(4, 10);
    expect(screen.getByText("Certo, você fica parado")).toBeOnTheScreen();
  });

  it("mostra o movimento logo depois da resposta, sem ninguém pedir", async () => {
    await abrirTreino();
    const antes = setas();
    await responder(9, 10);
    expect(setas()).toBeGreaterThan(antes);
    expect(pecaE()).not.toHaveAnimatedStyle(emMetros(4, 14));
    expect(pecaE()).not.toHaveAnimatedStyle(emMetros(4, 10));
    await verAnimacao();
    expect(pecaE()).toHaveAnimatedStyle(emMetros(4, 10));
  });

  it("nunca pula: a peça anda pouco de um quadro ao outro, até o fim e de volta", async () => {
    await abrirTreino();
    const saltos: number[] = [];
    // Fica fora da função para pegar também o salto que acontece no próprio toque.
    let antes = lugarDaPecaE();
    const seguirPeca = async (ms: number) => {
      for (let t = 0; t < ms; t += 16) {
        await esperar(16);
        const agora = lugarDaPecaE();
        saltos.push(Math.hypot(agora.x - antes.x, agora.y - antes.y));
        antes = agora;
      }
    };
    // O toque simulado comum leva alguns quadros; este não gasta tempo nenhum.
    const tocarNoAto = (nome: string) => fireEvent.press(botao(nome));
    await tocarNaQuadra(9, 10);
    await seguirPeca(600);
    await tocarNoAto("Continuar");
    await seguirPeca(600);
    await tocarNaQuadra(4, 10);
    await seguirPeca(600);
    await tocarNoAto("Ver resultado");
    await seguirPeca(600);
    await tocarNoAto("Treinar de novo");
    await seguirPeca(700);
    expect(pecaE()).toHaveAnimatedStyle(emMetros(4, 14));
    expect(Math.max(...saltos)).toBeLessThan(0.6);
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
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
    expect(screen.getByRole("img", { name: "Passo 0 de 2" })).toBeOnTheScreen();
  });

  it("não conta duas vezes o mesmo passo", async () => {
    await abrirTreino();
    await responder(4, 10);
    expect(screen.queryByTestId("area-de-toque")).not.toBeOnTheScreen();
  });

  it("treina a variante escolhida em Aprender", async () => {
    await abrir();
    await escolher(/^Passa/);
    await irParaTreinar();
    await responder(4, 14);
    expect(screen.getByText("E passa para P.")).toBeOnTheScreen();
  });

  it("recomeça quando a pessoa troca de posição", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await escolher("Pivô");
    expect(screen.getByRole("img", { name: "Passo 0 de 2" })).toBeOnTheScreen();
    await responder(10, 5);
    expect(screen.getByText("Certo, você fica parado")).toBeOnTheScreen();
  });

  it("recomeça quando a pessoa troca de variante, sem sair de Treinar", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await escolher(/^Passa/);
    expect(screen.getByRole("img", { name: "Passo 0 de 1" })).toBeOnTheScreen();
    await responder(4, 14);
    expect(screen.getByText("E passa para P.")).toBeOnTheScreen();
  });

  it("mostra sempre o movimento do passo respondido, quantas vezes a pessoa pedir", async () => {
    await abrirTreino();
    await responder(4, 10);
    const primeira = caminhos();
    await verAnimacao();
    await tocar("Ver de novo");
    expect(caminhos()).toEqual(primeira);
    await esperar(DURACAO_DO_DESLIZE + 20);
    expect(pecaE()).not.toHaveAnimatedStyle(emMetros(4, 10));
    await verAnimacao();
    expect(pecaE()).toHaveAnimatedStyle(emMetros(4, 10));
  });

  it("anima de novo o último passo", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    const antes = setas();
    await responder(4, 10);
    const primeira = caminhos();
    await verAnimacao();
    await tocar("Ver de novo");
    expect(caminhos()).toEqual(primeira);
    expect(setas()).toBeGreaterThan(antes);
  });

  it("leva as peças ao fim do passo quando a pessoa continua no meio do movimento", async () => {
    await abrirTreino();
    await responder(9, 10);
    expect(pecaE()).not.toHaveAnimatedStyle(emMetros(4, 10));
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

  it("não deixa posição debaixo do dedo quando o toque em Continuar sai duplo", async () => {
    await abrirTreino();
    await responder(4, 10);
    await tocar("Continuar");
    expect(screen.queryByRole("radio")).toBeNull();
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
    expect(screen.getByText("Você sabe a sua parte.")).toBeOnTheScreen();
    expect(screen.getByText("Você acertou 2 de 2")).toBeOnTheScreen();
    await respirar();
    await tocar("Treinar de novo");
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
  });

  it("segue de onde estava quando a pessoa toca na posição que já é a dela", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await escolher("Ala esquerda");
    expect(screen.getByRole("img", { name: "Passo 1 de 2" })).toBeOnTheScreen();
  });

  it("mostra a variante embaixo do nome da tática, nos dois modos", async () => {
    await abrir();
    expect(screen.getAllByText("Chuta")).toHaveLength(1);
    await irParaTreinar();
    expect(screen.getAllByText("Chuta")).toHaveLength(1);
  });

  it("mostra no topo a variante que a pessoa escolheu, não a primeira", async () => {
    await abrir();
    await escolher(/^Passa/);
    await irParaTreinar();
    expect(screen.getByText("Passa")).toBeOnTheScreen();
    expect(screen.queryByText("Chuta")).not.toBeOnTheScreen();
  });

  it("aceita Fico parado, certo ou não, sem marca sobre a peça", async () => {
    await abrirTreino();
    await tocar("Fico parado");
    expect(screen.getByText("A 4 m do combinado")).toBeOnTheScreen();
    expect(marcasDeToque()).toBe(0);
    await respirar();
    await seguir();
    await tocar("Fico parado");
    expect(screen.getByText("Certo, você fica parado")).toBeOnTheScreen();
  });

  it("explica quando o certo era ficar parado", async () => {
    await abrirTreino();
    await responder(4, 10);
    await seguir();
    await responder(10, 10);
    expect(screen.getByText("Era para ficar parado")).toBeOnTheScreen();
    expect(marcasDeToque()).toBe(1);
  });

  it("treina pelo teclado, com a instrução da mira", async () => {
    await abrirTreino();
    const mira = screen.getByRole("slider", { name: "Mira" });
    await fireEvent(mira, "focus");
    expect(screen.getByText("Mova a mira com as setas e confirme com Enter.")).toBeOnTheScreen();
    for (let i = 0; i < 6; i++) await teclar(mira, "ArrowUp");
    await teclar(mira, "Enter");
    expect(screen.getByText("Certo, a 1 m do combinado")).toBeOnTheScreen();
  });

  it("diz na quadra o que a pessoa respondeu, com toque ou sem", async () => {
    await abrirTreino();
    const quemSou = "Você é E, ala esquerda.";
    const quadra = (name: string) => screen.getByRole("img", { name });
    await tocar("Fico parado");
    expect(
      quadra(`${quemSou} Você escolheu ficar parado; o ponto combinado está marcado.`),
    ).toBeOnTheScreen();
    await respirar();
    await seguir();
    await tocar("Fico parado");
    expect(quadra(`${quemSou} Você fica parado.`)).toBeOnTheScreen();
    await respirar();
    await seguir("Ver resultado");
    await tocar("Treinar de novo");
    await medirQuadra();
    // As peças voltam dois passos, e a quadra espera por elas.
    await verAnimacao();
    await responder(9, 10);
    expect(quadra(`${quemSou} Seu toque e o ponto combinado.`)).toBeOnTheScreen();
  });

  describe("logo depois de a tela mudar", () => {
    it("não aceita resposta", async () => {
      await abrirTreino();
      await responder(4, 10);
      await tocar("Continuar");
      await tocar("Fico parado");
      expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
    });

    it("não recomeça o movimento nem continua", async () => {
      await abrirTreino();
      await tocarNaQuadra(9, 10);
      await tocar("Ver de novo");
      await tocar("Continuar");
      expect(screen.getByText("A 5 m do combinado")).toBeOnTheScreen();
      await verAnimacao();
      expect(pecaE()).toHaveAnimatedStyle(emMetros(4, 10));
    });
  });

  describe("pelo teclado", () => {
    const area = () => screen.getByTestId("area-de-toque");

    /** Responde no lugar onde a mira nasce. */
    async function responderPeloTeclado() {
      await fireEvent(area(), "focus");
      await teclar(area(), "Enter");
      await respirar();
    }
    async function apertarPeloTeclado(nome: string) {
      await teclar(botao(nome), "Enter");
      await seguir(nome);
    }

    it("leva o foco da quadra a Continuar e de volta à quadra", async () => {
      await abrirTreino();
      await responderPeloTeclado();
      expect(emFoco()).toBe("Continuar");
      await fireEvent(botao("Continuar"), "keyDownCapture", { nativeEvent: { key: "Enter" } });
      await fireEvent.press(botao("Continuar"));
      await respirar();
      expect(emFoco()).toBe("Mira");
    });

    it("leva o foco ao primeiro passo do resultado, e dele a Próximo passo", async () => {
      await terminarPeloTeclado();
      expect(emFoco()).toBe("Passo 1: longe. Rever");
      await apertarPeloTeclado("Passo 1: longe. Rever");
      expect(emFoco()).toBe("Próximo passo");
    });

    it("não mexe no foco de quem voltou a usar o dedo", async () => {
      await abrirTreino();
      await responderPeloTeclado();
      jest.clearAllMocks();
      await fireEvent(botao("Continuar"), "startShouldSetResponderCapture");
      await seguir();
      expect(emFoco()).toBeNull();
    });

    it("troca de posição com duas setas seguidas, sem pular nenhuma", async () => {
      await abrirTreino();
      await abrirOpcoes();
      await teclar(opcao("Ala esquerda"), "ArrowLeft");
      expect(emFoco()).toBe("Ala direita");
      await teclar(opcao("Ala direita"), "ArrowLeft");
      expect(emFoco()).toBe("Fixo");
      expect(opcao("Fixo")).toBeChecked();
      expect(await AsyncStorage.getItem("prancheta:posicao")).toBe("F");
    });

    it("deixa o foco na posição escolhida quando a troca sai do resultado", async () => {
      await terminarPeloTeclado();
      await abrirOpcoes();
      await teclar(opcao("Ala esquerda"), "ArrowRight");
      expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
      expect(emFoco()).toBe("Pivô");
      await teclar(opcao("Pivô"), "ArrowRight");
      expect(opcao("Fixo")).toBeChecked();
    });

    async function terminarPeloTeclado() {
      await abrirTreino();
      await responderPeloTeclado();
      await apertarPeloTeclado("Continuar");
      await responderPeloTeclado();
      await apertarPeloTeclado("Ver resultado");
    }
  });

  describe("resultado", () => {
    async function terminar() {
      await abrirTreino();
      await responder(9, 10);
      await seguir();
      await responder(4, 10);
      await tocar("Ver resultado");
    }

    it("mostra um cartão por passo e diz qual rever", async () => {
      await terminar();
      expect(screen.getByText("Toque no passo 1 para rever.")).toBeOnTheScreen();
      expect(botao("Passo 1: longe. Rever")).toBeOnTheScreen();
      expect(botao("Passo 2: certo. Rever")).toBeOnTheScreen();
    });

    it("leva do cartão ao passo em Aprender, e volta ao início pelo botão do topo", async () => {
      await terminar();
      await respirar();
      await tocar("Passo 1: longe. Rever");
      expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
      expect(screen.getByText("E conduz.")).toBeOnTheScreen();
      await medirQuadra();
      expect(pecaE()).toHaveAnimatedStyle(emMetros(4, 10));
      await irParaTreinar();
      await tocar("Aprender");
      expect(botao("Ver o primeiro passo")).toBeOnTheScreen();
    });

    it("não muda de passo quando o toque no cartão sai duplo", async () => {
      await terminar();
      await tocar("Passo 1: longe. Rever");
      expect(screen.getByText("Você acertou 1 de 2")).toBeOnTheScreen();
      await respirar();
      await tocar("Passo 1: longe. Rever");
      await tocar("Próximo passo");
      expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
      await respirar();
      await tocar("Próximo passo");
      expect(screen.getByText("Passo 2 de 2")).toBeOnTheScreen();
    });

    it("não responde quando o toque na posição sai duplo: o painel continua aberto", async () => {
      await terminar();
      await respirar();
      await abrirOpcoes();
      await apertar(opcao("Pivô"));
      await apertar(opcao("Pivô"));
      expect(opcao("Pivô")).toBeChecked();
      expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
    });

    it("não reproduz nem volta quando o toque no cartão sai duplo", async () => {
      await terminar();
      await respirar();
      await tocar("Passo 2: certo. Rever");
      await tocar("Reproduzir tudo");
      expect(screen.getByText("Passo 2 de 2")).toBeOnTheScreen();
      await tocar("Voltar um passo");
      expect(screen.getByText("Passo 2 de 2")).toBeOnTheScreen();
    });
  });

  it("encolhe a quadra em celular baixo e segue medindo o toque", async () => {
    await abrirTreino();
    await fireEvent(screen.getByTestId("entorno"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 307 } },
    });
    const { maxWidth } = StyleSheet.flatten(screen.getByTestId("quadra").props.style);
    expect(Math.round(maxWidth)).toBe(291);
    await responder(5.6, 10);
    expect(screen.getByText("Certo, a 1,6 m do combinado")).toBeOnTheScreen();
  });

  it("o painel tem a mesma altura na pergunta, na resposta e no resultado", async () => {
    const altura = () =>
      StyleSheet.flatten(screen.getByTestId("lugar-do-texto").props.style).height;
    await abrirTreino();
    const pergunta = altura();
    await responder(4, 10);
    expect(altura()).toBe(pergunta);
    await seguir();
    await responder(4, 10);
    await seguir("Ver resultado");
    const cartao = StyleSheet.flatten(botao(/^Passo 1/).props.style).height;
    const barras = 6;
    expect(altura() + cartao).toBe(pergunta + barras);
    // Muitos passos correm de lado, numa linha só.
    expect(screen.getByTestId("passos-respondidos").props.horizontal).toBe(true);
  });

  describe("a quadra só aceita toque quando as peças acabam de chegar", () => {
    const semResposta = () => expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
    /** Passou do eco do toque, e a volta ainda não terminou. */
    async function tocarNoMeioEDepois() {
      await esperar(DURACAO_DO_DESLIZE - 40);
      await tocarNaQuadra(4, 10);
      semResposta();
      await verAnimacao();
      await tocarNaQuadra(4, 10);
      expect(screen.queryByText("Para onde você vai?")).toBeNull();
    }

    it("depois de Continuar", async () => {
      await abrirTreino();
      await responder(4, 10);
      await tocar("Continuar");
      await tocarNoMeioEDepois();
    });

    it("depois de Treinar de novo", async () => {
      await abrirTreino();
      for (const nome of ["Continuar", "Ver resultado"]) {
        await responder(4, 10);
        await seguir(nome);
      }
      await verAnimacao();
      await tocar("Treinar de novo");
      await tocarNoMeioEDepois();
    });

    it("depois de trocar de posição", async () => {
      await abrirTreino();
      await responder(4, 10);
      await seguir();
      await verAnimacao();
      await abrirOpcoes();
      await apertar(opcao("Pivô"));
      await tocarNoMeioEDepois();
    });
  });

  it("não conta como resposta quando o dedo arrasta", async () => {
    await abrirTreino();
    await tocarNaQuadra(4, 10, 40);
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
    await tocarNaQuadra(4, 10, 3);
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
  });

  it("põe a pergunta no segundo nível de título, abaixo do nome da tática", async () => {
    await abrirTreino();
    expect(screen.getByRole("heading", { name: "Para onde você vai?" })).toHaveProp(
      "aria-level",
      2,
    );
  });
});

const setas = () => screen.container.queryAll((no) => no.type === "RNSVGLinearGradient").length;

/** O disco amarelo de meio metro que marca onde a pessoa tocou. */
const marcasDeToque = () =>
  screen.container.queryAll((no) => no.type === "RNSVGCircle" && no.props.r === 0.5).length;

/** Todo traço que a tela desenha agora, setas e marcas incluídas. */
const caminhos = (): string[] =>
  screen.container.queryAll((no) => no.type === "RNSVGPath").map((no) => no.props.d);
