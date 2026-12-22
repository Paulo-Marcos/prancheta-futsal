import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, screen } from "@testing-library/react-native";
import { View } from "react-native";
import { TRACOS } from "@/compartilhado/controles/Icone";
import { alturas } from "@/compartilhado/tema/tema";
import { TATICA } from "./taticaDeTeste";
import {
  abrir,
  abrirOpcoes,
  apertar,
  botao,
  escolher,
  esperar,
  lugarDaPecaE,
  respirar,
  tocar,
} from "./telaDeTeste";
import { DURACAO_DO_DESLIZE, DURACAO_DO_PASSO, PAUSA_ENTRE_PASSOS } from "./useReproducao";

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

describe("em tela estreita somem os ícones, nunca o nome", () => {
  const medirLinha = (width: number) =>
    fireEvent(screen.getByTestId("botoes-de-aprender"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width, height: 52 } },
    });

  it.each([
    ["360", 320, [VER_TUDO, ["Primeiro passo", TRACOS.avanca]], 102],
    ["355", 315, [VER_TUDO, ["Primeiro passo"]], 102],
    ["344", 304, [VER_TUDO, ["Primeiro passo"]], 102],
    ["320", 280, [["Ver tudo"], ["Primeiro passo"]], 78],
  ])("em %s px", async (_, largura, botoes, verTudo) => {
    await abrir();
    await medirLinha(largura);
    expect(linha()).toEqual([VOLTAR, ...botoes]);
    expect(botao("Ver tudo")).toHaveStyle({ width: verTudo });
  });

  it("Parar também fica só com o nome", async () => {
    await abrir();
    await medirLinha(280);
    await tocar("Ver tudo");
    expect(linha()[1]).toEqual(["Parar"]);
    expect(botao("Parar")).toHaveStyle({ width: 78 });
  });
});

describe("Ver tudo e Parar", () => {
  const passoNaTela = () => screen.getByText(/^Passo \d de 2$/).children.join("");
  const tocaSozinha = () => screen.queryByRole("button", { name: "Parar" }) !== null;
  /** Os toques daqui duram um instante, para caber entre dois quadros da animação. */
  const encostar = (nome: string) => fireEvent.press(botao(nome));
  const ATE_O_SEGUNDO = DURACAO_DO_PASSO + PAUSA_ENTRE_PASSOS;

  it("enquanto toca, o mesmo botão diz Parar, na mesma largura", async () => {
    await abrir();
    const verTudo = botao("Ver tudo");
    await encostar("Ver tudo");
    expect(linha()).toEqual([VOLTAR, [TRACOS.parar, "Parar"], ["Próximo passo", TRACOS.avanca]]);
    // É o mesmo elemento: quem está com o foco nele continua nele.
    expect(botao("Parar")).toBe(verTudo);
    expect(botao("Parar")).toHaveStyle({ width: 102 });
    expect(View.prototype.focus).not.toHaveBeenCalled();
  });

  it("parar no meio leva a peça ao fim do passo da tela, sem pular", async () => {
    await abrir();
    const inicio = lugarDaPecaE().y;
    await encostar("Ver tudo");
    await esperar(DURACAO_DO_PASSO / 2);
    let antes = lugarDaPecaE().y;
    expect(antes).toBeLessThan(inicio);
    expect(antes).toBeGreaterThan(inicio - 4);
    await encostar("Parar");
    expect(lugarDaPecaE().y).toBeCloseTo(antes);
    for (let ms = 0; ms < DURACAO_DO_DESLIZE + 50; ms += 16) {
      await esperar(16);
      const agora = lugarDaPecaE().y;
      expect(agora).toBeLessThanOrEqual(antes + 0.001);
      expect(antes - agora).toBeLessThan(0.4);
      antes = agora;
    }
    expect(antes).toBeCloseTo(inicio - 4);
    await esperar(20_000);
    expect(passoNaTela()).toBe("Passo 1 de 2");
    expect(tocaSozinha()).toBe(false);
  });

  it("ao terminar sozinha volta a Ver tudo", async () => {
    await abrir();
    await encostar("Ver tudo");
    await esperar(ATE_O_SEGUNDO + DURACAO_DO_PASSO / 2);
    expect(tocaSozinha()).toBe(true);
    await esperar(DURACAO_DO_PASSO);
    expect(linha()).toEqual([VOLTAR, VER_TUDO, ["Agora treine"]]);
  });

  it.each([
    ["avançar", () => encostar("Próximo passo")],
    ["voltar", () => encostar("Voltar um passo")],
    ["tocar numa barra", () => encostar("Ir para o passo 1")],
    ["trocar de variante", () => escolher(/^Passa/)],
  ])("%s encerra a reprodução", async (_, agir) => {
    await abrir();
    await encostar("Ver tudo");
    await esperar(DURACAO_DO_PASSO / 2);
    await agir();
    expect(tocaSozinha()).toBe(false);
    const antes = linha();
    await esperar(20_000);
    expect(linha()).toEqual(antes);
  });

  it("sair para editar encerra a reprodução: a volta encontra a tela parada", async () => {
    await abrir(TATICA, true);
    await encostar("Ver tudo");
    await esperar(DURACAO_DO_PASSO / 2);
    await abrirOpcoes();
    await apertar(botao(/^Editar na quadra/));
    expect(tocaSozinha()).toBe(false);
    await esperar(20_000);
    expect(passoNaTela()).toBe("Passo 1 de 2");
  });

  it("o toque duplo em Ver tudo não começa e para", async () => {
    await abrir();
    await encostar("Ver tudo");
    await esperar(150);
    await encostar("Parar");
    expect(tocaSozinha()).toBe(true);
  });

  it("nem o toque duplo em Parar para e recomeça", async () => {
    await abrir();
    await encostar("Ver tudo");
    await esperar(DURACAO_DO_PASSO / 2);
    await encostar("Parar");
    await esperar(150);
    await encostar("Ver tudo");
    expect(tocaSozinha()).toBe(false);
  });

  it("quem ia parar quando ela termina sozinha não a recomeça", async () => {
    await abrir();
    await encostar("Ver tudo");
    await esperar(ATE_O_SEGUNDO + DURACAO_DO_PASSO + 20);
    expect(tocaSozinha()).toBe(false);
    await encostar("Ver tudo");
    expect(passoNaTela()).toBe("Passo 2 de 2");
    await esperar(400);
    await encostar("Ver tudo");
    expect(passoNaTela()).toBe("Passo 1 de 2");
  });

  it("quem ia avançar quando chega o último passo não sai para Treinar", async () => {
    await abrir();
    await encostar("Ver tudo");
    await esperar(ATE_O_SEGUNDO + 100);
    await encostar("Agora treine");
    expect(passoNaTela()).toBe("Passo 2 de 2");
    await esperar(400);
    await encostar("Agora treine");
    expect(screen.getByText("Para onde você vai?")).toBeOnTheScreen();
  });

  it("mas parar e voltar valem nessa mesma hora", async () => {
    await abrir();
    for (const [nome, passo] of [
      ["Parar", "Passo 2 de 2"],
      ["Voltar um passo", "Passo 1 de 2"],
    ] as const) {
      await encostar("Ver tudo");
      expect(passoNaTela()).toBe("Passo 1 de 2");
      // Do fim, ela antes volta ao começo: o último passo não chega sempre na mesma hora.
      for (let i = 0; passoNaTela() !== "Passo 2 de 2" && i < 200; i++) await esperar(20);
      await encostar(nome);
      expect(tocaSozinha()).toBe(false);
      expect(passoNaTela()).toBe(passo);
      await respirar();
    }
  });
});
