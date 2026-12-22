import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { useCanGoBack, usePreventRemove } from "expo-router";
import { StyleSheet } from "react-native";
import { largar, puxarFora } from "@/compartilhado/controles/arrastoDeTeste";
import { PROPORCAO } from "@/compartilhado/quadra/enquadramento";
import { TATICA } from "./taticaDeTeste";
import { LUGAR_DO_TEXTO } from "./TextoDoPasso";
import {
  abrir,
  abrirOpcoes,
  apertar,
  botao,
  emFoco,
  escolher,
  fecharOpcoes,
  esperar,
  larguraDaQuadra,
  lugarDaPecaE,
  medirQuadra,
  opcao,
  pecaE,
  respirar,
  teclar,
  tocar,
  verAnimacao,
} from "./telaDeTeste";
import { DURACAO_DO_DESLIZE, DURACAO_DO_PASSO, PAUSA_ENTRE_PASSOS } from "./useReproducao";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn() },
  useCanGoBack: jest.fn(() => true),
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

describe("Aprender", () => {
  it("abre pausada, na posição inicial", async () => {
    await abrir();
    await act(() => jest.advanceTimersByTime(10_000));
    expect(screen.getByRole("img", { name: /posição inicial/ })).toBeOnTheScreen();
    expect(botao("Voltar um passo")).toBeDisabled();
  });

  it("avança e volta por toque, até o fim", async () => {
    await abrir();
    await tocar("Ver o primeiro passo");
    expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
    expect(screen.getByText("E conduz.")).toBeOnTheScreen();
    await tocar("Próximo passo");
    expect(screen.getByText("E chuta.")).toBeOnTheScreen();
    await respirar();
    await tocar("Voltar um passo");
    expect(screen.getByText("Passo 1 de 2")).toBeOnTheScreen();
    await tocar("Voltar um passo");
    expect(botao("Ver o primeiro passo")).toBeOnTheScreen();
  });

  it("no início diz quando usar, e em cada passo o que você faz", async () => {
    await abrir();
    expect(screen.getByText("Quando usar")).toBeOnTheScreen();
    expect(screen.getByText("Use quando o gol está aberto.")).toBeOnTheScreen();
    expect(screen.queryByText(/^Você /)).toBeNull();
    await tocar("Ver o primeiro passo");
    expect(screen.getByText("Você conduz")).toBeOnTheScreen();
    await tocar("Próximo passo");
    expect(screen.getByText("Você finaliza")).toBeOnTheScreen();
    await escolher("Pivô");
    expect(screen.getByText("Você fica parado")).toBeOnTheScreen();
  });

  it("sem quando usar, o início explica o que se vê", async () => {
    const [principal] = TATICA.variantes;
    await abrir({ ...TATICA, variantes: [{ ...principal, quandoUsar: "" }] });
    expect(screen.getByText("Posição inicial")).toBeOnTheScreen();
    expect(screen.getByText("Veja onde cada um começa.")).toBeOnTheScreen();
  });

  it("no último passo, chama para treinar a mesma variante e posição", async () => {
    await abrir();
    await escolher("Pivô", /^Passa/);
    await tocar("Ver o primeiro passo");
    await respirar();
    await tocar("Agora treine");
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
    expect(screen.getByText("Passa")).toBeOnTheScreen();
    expect(screen.getByRole("img", { name: "Você é P, pivô." })).toBeOnTheScreen();
  });

  it("não vai treinar quando o toque que chega ao último passo sai duplo", async () => {
    await abrir();
    await tocar("Ir para o passo 1");
    await tocar("Próximo passo");
    await tocar("Agora treine");
    expect(screen.getByText("Passo 2 de 2")).toBeOnTheScreen();
  });

  it("quem chega a Treinar pelo teclado segue da mira", async () => {
    await abrir();
    await tocar("Ir para o passo 2");
    await teclar(botao("Agora treine"), "Enter");
    await fireEvent.press(botao("Agora treine"));
    expect(emFoco()).toBe("Mira");
  });

  it("passa o foco ao botão principal ao chegar no início, onde Voltar se apaga", async () => {
    await abrir();
    await tocar("Ir para o passo 2");
    jest.clearAllMocks();
    await tocar("Voltar um passo");
    expect(emFoco()).toBeNull();
    await tocar("Voltar um passo");
    expect(emFoco()).toBe("Ver o primeiro passo");
  });

  it("desliza as peças ao voltar e pela barra, sem pular", async () => {
    await abrir();
    const [inicio, fim] = [lugarDaPecaE().y, lugarDaPecaE().y - 4];
    const deslizaAte = async (nome: string, y: number) => {
      await fireEvent.press(botao(nome));
      await esperar(DURACAO_DO_DESLIZE / 2);
      expect(lugarDaPecaE().y).toBeGreaterThan(fim);
      expect(lugarDaPecaE().y).toBeLessThan(inicio);
      await verAnimacao();
      expect(lugarDaPecaE().y).toBeCloseTo(y);
    };
    await deslizaAte("Ir para o passo 1", fim);
    await deslizaAte("Voltar um passo", inicio);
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
    expect(botao("Ver o primeiro passo")).toBeOnTheScreen();
  });

  it("troca de variante, diz quando usar e volta ao início", async () => {
    await abrir();
    await tocar("Ver o primeiro passo");
    await escolher(/^Passa/);
    expect(screen.getByText("Use quando o goleiro sai.")).toBeOnTheScreen();
    expect(botao("Ver o primeiro passo")).toBeOnTheScreen();
  });

  it("não oferece escolha quando só há uma variante", async () => {
    await abrir({ ...TATICA, variantes: [TATICA.variantes[0]] });
    expect(screen.getByText("Use quando o gol está aberto.")).toBeOnTheScreen();
    await abrirOpcoes();
    expect(screen.queryByRole("radio", { name: /^Chuta/ })).not.toBeOnTheScreen();
  });

  it("descreve o passo no rótulo da quadra", async () => {
    await abrir();
    await tocar("Ver o primeiro passo");
    expect(
      screen.getByRole("img", { name: "Paralela, passo 1 de 2. E conduz." }),
    ).toBeOnTheScreen();
  });
});

describe("textos do técnico", () => {
  const [principal] = TATICA.variantes;
  const comTexto = (texto: string) => ({
    ...TATICA,
    variantes: [
      {
        ...principal,
        desenho: {
          ...principal.desenho,
          passos: principal.desenho.passos.map((passo) => ({ ...passo, texto })),
        },
      },
    ] as const,
  });
  const alturaDoLugar = () =>
    StyleSheet.flatten(screen.getByTestId("lugar-do-texto").props.style).height;

  it("curto ou comprido, ocupa o mesmo lugar em Aprender e na resposta", async () => {
    const alturas = [];
    for (const texto of ["Vai.", "palavra ".repeat(25).trim()]) {
      await abrir(comTexto(texto));
      await tocar("Ver o primeiro passo");
      alturas.push(alturaDoLugar());
      // O que passa do lugar rola ali dentro, sem empurrar os botões.
      expect(screen.getByText(texto).parent?.parent?.type).toMatch(/ScrollView/);
      await tocar("Treinar");
      await respirar();
      alturas.push(alturaDoLugar());
      await tocar("Fico parado");
      alturas.push(alturaDoLugar());
      await screen.unmount();
    }
    expect(new Set(alturas)).toEqual(new Set([LUGAR_DO_TEXTO]));
  });

  /** Mede o espaço da quadra e o texto mais comprido da variante. */
  async function medir(alturaDoEntorno: number, textoMaisAlto: number) {
    await medirQuadra(390, alturaDoEntorno);
    await avisarAltura("medidor-de-textos", textoMaisAlto);
  }
  const avisarAltura = (id: string, height: number) =>
    fireEvent(screen.getByTestId(id, { includeHiddenElements: true }), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 300, height } },
    });
  const estiloDe = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

  it("quando sobra altura, cresce igual em toda etapa, sem mexer na quadra", async () => {
    await abrir(comTexto("palavra ".repeat(25).trim()));
    await medir(600, 150);
    const conferir = () => {
      // O selo da resposta e o respiro, mais o texto inteiro.
      expect(alturaDoLugar()).toBe(36 + 150);
      expect(larguraDaQuadra()).toBe(390);
      // O painel sobe sobre a sobra, e a quadra fica no meio do que resta dela.
      expect(estiloDe("entorno").paddingBottom).toBe(36 + 150 - LUGAR_DO_TEXTO);
    };
    conferir();
    await tocar("Ver o primeiro passo");
    conferir();
    await tocar("Próximo passo");
    conferir();
    await respirar();
    await tocar("Treinar");
    conferir();
    await respirar();
    await tocar("Fico parado");
    conferir();
  });

  it("conta a segunda linha do título, que uma ação comprida pede", async () => {
    await abrir(comTexto("palavra ".repeat(25).trim()));
    await medir(600, 150);
    // "Passo 2 de 2" numa linha e "Você toca no espaço e corre" na outra.
    await avisarAltura("medidor-de-titulos", 40);
    expect(alturaDoLugar()).toBe(40 + 2 + 150);
    // Numa linha só, o selo da resposta ainda é o mais alto.
    await avisarAltura("medidor-de-titulos", 20);
    expect(alturaDoLugar()).toBe(36 + 150);
  });

  it("mede os títulos de todas as posições: trocar de posição não mexe na quadra", async () => {
    await abrir();
    const medidos = () =>
      screen
        .getByTestId("medidor-de-titulos", { includeHiddenElements: true })
        .queryAll(({ type }) => type === "Text")
        .map((no) => no.children.join(""));
    const antes = medidos();
    // O que faz quem foi escolhido e o que faria outra posição.
    expect(antes).toEqual(expect.arrayContaining(["Você conduz", "Você fica parado"]));
    await escolher("Pivô");
    expect(medidos()).toEqual(antes);
  });

  it.each([
    ["só até onde sobra", 430, 150, LUGAR_DO_TEXTO + 430 - 390 / PROPORCAO],
    ["nada, quando a quadra usa tudo", 307, 150, LUGAR_DO_TEXTO],
    ["nada, quando o texto já cabe", 600, 46, LUGAR_DO_TEXTO],
  ])("cresce %s", async (_, entorno, texto, altura) => {
    await abrir();
    await medir(entorno, texto);
    expect(alturaDoLugar()).toBeCloseTo(altura);
  });

  it("mede todos os textos da variante, sem lê-los em voz alta", async () => {
    await abrir();
    for (const texto of ["E conduz.", "E chuta.", "Use quando o gol está aberto."]) {
      const doMedidor = screen
        .getAllByText(texto, { includeHiddenElements: true })
        .filter((no) => !screen.queryAllByText(texto).includes(no));
      expect(doMedidor).toHaveLength(1);
    }
  });

  it("mostra que há mais texto até a pessoa chegar ao fim dele", async () => {
    const pista = () => screen.queryByTestId("tem-mais-texto", { includeHiddenElements: true });
    await abrir();
    const texto = () => screen.getByTestId("texto-do-passo");
    await avisarAltura("texto-do-passo", 73);
    await fireEvent(texto(), "contentSizeChange", 300, 73);
    expect(pista()).toBeNull();
    await fireEvent(texto(), "contentSizeChange", 300, 126);
    expect(pista()).not.toBeNull();
    await fireEvent.scroll(texto(), { nativeEvent: { contentOffset: { x: 0, y: 52 } } });
    expect(pista()).toBeNull();
  });
});

describe("Aprender e Treinar", () => {
  it("um botão só troca de modo e diz para onde leva", async () => {
    await abrir();
    expect(screen.queryByRole("tab")).toBeNull();
    await tocar("Treinar");
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Treinar" })).toBeNull();
    await respirar();
    await tocar("Aprender");
    expect(botao("Ver o primeiro passo")).toBeOnTheScreen();
  });

  it("não volta quando o toque de trocar sai duplo", async () => {
    await abrir();
    await tocar("Treinar");
    await tocar("Aprender");
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
  });
});

describe("Opções", () => {
  it("a aba diz quem você é e abre o painel com a escolha marcada", async () => {
    await abrir();
    expect(botao("Abrir opções. Você é E, ala esquerda")).toBeCollapsed();
    await abrirOpcoes();
    expect(opcao("Ala esquerda")).toBeChecked();
    expect(opcao("Chuta. Use quando o gol está aberto.")).toBeChecked();
    expect(opcao("Passa. Use quando o goleiro sai.")).not.toBeChecked();
  });

  it("voltar, no navegador, fecha o painel antes de sair da tática", async () => {
    const saida = () => jest.mocked(usePreventRemove).mock.lastCall!;
    await abrir();
    expect(saida()[0]).toBe(false);
    await abrirOpcoes();
    const [segura, voltar] = saida();
    expect(segura).toBe(true);
    await act(() => (voltar as () => void)());
    await respirar();
    expect(screen.queryByRole("heading", { name: "Opções" })).toBeNull();
    expect(saida()[0]).toBe(false);
  });

  it("não segura quem chegou por um link, sem tela atrás", async () => {
    jest.mocked(useCanGoBack).mockReturnValue(false);
    await abrir();
    await abrirOpcoes();
    expect(jest.mocked(usePreventRemove).mock.lastCall![0]).toBe(false);
    jest.mocked(useCanGoBack).mockReturnValue(true);
  });

  it("a aba conta se o painel está aberto", async () => {
    const aba = () => screen.getByRole("button", { name: /^Abrir/, includeHiddenElements: true });
    await abrir();
    expect(aba()).toBeCollapsed();
    await abrirOpcoes();
    expect(aba()).toBeExpanded();
    await fecharOpcoes();
    expect(aba()).toBeCollapsed();
  });

  it("puxar o painel branco abre as opções, menos com a resposta na tela", async () => {
    const branco = () => screen.getByTestId("painel-branco", { includeHiddenElements: true });
    await abrir();
    for (const troca of ["Treinar", null]) {
      await puxarFora(branco(), [-10, 0], [-120, 0]);
      await largar(branco());
      await respirar();
      expect(screen.getByRole("heading", { name: "Opções" })).toBeOnTheScreen();
      await fecharOpcoes();
      if (troca) await tocar(troca);
    }
    await tocar("Fico parado");
    expect(branco().props.onResponderGrant).toBeUndefined();
  });

  it("escolher vale na hora e deixa o painel aberto", async () => {
    await abrir();
    await abrirOpcoes();
    await apertar(opcao("Pivô"));
    await apertar(opcao(/^Passa/));
    expect(opcao("Pivô")).toBeChecked();
    expect(opcao(/^Passa/)).toBeChecked();
    // No painel e, atrás dele, na dica da etapa.
    expect(screen.getAllByText("Use quando o goleiro sai.")).toHaveLength(2);
  });

  it("lembra a posição escolhida quando a pessoa volta", async () => {
    await abrir();
    await escolher("Pivô");
    await screen.unmount();
    await abrir();
    await abrirOpcoes();
    expect(opcao("Pivô")).toBeChecked();
    expect(opcao("Ala esquerda")).not.toBeChecked();
  });
});

it("a quadra troca de modo já no tamanho certo, sem esperar outra medida", async () => {
  await abrir();
  await medirQuadra(360, 307);
  for (const [troca, passo] of [
    ["Treinar", "Para onde você vai?"],
    ["Aprender", "Quando usar"],
  ] as const) {
    await tocar(troca);
    expect(screen.getByText(passo)).toBeOnTheScreen();
    expect(larguraDaQuadra()).toBe(291);
    // As peças vêm junto com o chão.
    expect(pecaE()).toBeDefined();
    await respirar();
  }
});
