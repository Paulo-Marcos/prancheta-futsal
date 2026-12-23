import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { TRACOS } from "@/compartilhado/controles/Icone";
import { alturas, cores } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";
import { apertar, botao, emFoco, medirQuadra, respirar, teclar, tocar } from "./telaDeTeste";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn() },
  useCanGoBack: () => true,
  usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const VIDEOS = [{ url: "https://youtu.be/a", nome: "Final" }, { url: "https://vimeo.com/1" }];
const COM_VIDEO: Tatica = { ...TATICA, videos: VIDEOS };
const COM_TEXTO: Tatica = { ...TATICA, texto: "Sem pressa." };
const semPassos = (tatica: Tatica): Tatica => {
  const [principal] = tatica.variantes;
  return {
    ...tatica,
    variantes: [{ ...principal, desenho: { ...principal.desenho, passos: [] } }],
  };
};
const ha = (name: string | RegExp) => screen.queryByRole("button", { name }) !== null;
const folha = () => screen.queryByText("Antes de começar");

async function abrir(tatica: Tatica, resto = {}) {
  await render(<TelaDaTatica tatica={tatica} {...resto} />);
  await medirQuadra();
  await respirar();
}

beforeEach(async () => {
  jest.useFakeTimers();
  jest.mocked(router.push).mockClear();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

describe("no início, o lugar de Voltar mostra o que há para ver antes", () => {
  const EDITA = { editavel: true };
  const NA_EQUIPE = { editavel: true, semVideo: true };
  it.each<[string, Tatica, object, string, string]>([
    ["com vídeo", COM_VIDEO, {}, "Ver 2 vídeos", "Vídeo"],
    ["com um", { ...TATICA, videos: [VIDEOS[0]!] }, {}, "Ver vídeo", "Vídeo"],
    ["com os dois", { ...COM_VIDEO, texto: "a" }, {}, "Ver 2 vídeos e a orientação", "Vídeo"],
    ["só com orientação", COM_TEXTO, {}, "Dicas. Ver a orientação", "Dicas"],
    ["sem nada, para quem edita", TATICA, EDITA, "Pôr vídeo ou orientação", "Vídeo"],
    ["com orientação, na equipe", COM_TEXTO, NA_EQUIPE, "Dicas. Ver a orientação", "Dicas"],
  ])("%s", async (_, tatica, resto, rotulo, nome) => {
    await abrir(tatica, resto);
    expect(botao(rotulo)).toHaveTextContent(nome);
    expect(botao(rotulo)).toHaveStyle({ width: 56, height: alturas.botao });
    expect(ha("Voltar um passo")).toBe(false);
  });

  it.each<[string, Tatica, object]>([
    ["sem nada e sem poder editar", TATICA, {}],
    ["sem nada, na equipe", TATICA, NA_EQUIPE],
    ["orientação que não se vê", { ...TATICA, texto: "\u200b \n" }, {}],
  ])("%s: continua o Voltar apagado", async (_, tatica, resto) => {
    await abrir(tatica, resto);
    expect(botao("Voltar um passo")).toBeDisabled();
    expect(botao("Ver tudo")).toHaveStyle({ width: 102 });
  });

  it("“Ver tudo” cede a diferença, e “Primeiro passo” fica onde estava", async () => {
    await abrir(COM_VIDEO);
    expect(botao("Ver tudo")).toHaveStyle({ width: 98 });
    await tocar("Primeiro passo");
    expect(botao("Ver tudo")).toHaveStyle({ width: 102 });
    expect(botao("Voltar um passo")).toHaveStyle({ width: 52 });
  });

  it("na tela mais estreita também", async () => {
    await abrir(COM_VIDEO);
    await fireEvent(screen.getByTestId("botoes-de-aprender"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 280, height: 52 } },
    });
    expect(botao("Ver tudo")).toHaveStyle({ width: 74 });
  });

  it("o convite tem borda, e o que já há para ver tem fundo", async () => {
    await abrir(TATICA, EDITA);
    expect(botao(/^Pôr/)).toHaveStyle({ backgroundColor: cores.cartao, borderColor: cores.linha });
    expect(botao(/^Pôr/).queryAll(({ type }) => type === "RNSVGPath")[0]!.props.d).toBe(
      TRACOS.mais,
    );
    await screen.unmount();
    await abrir(COM_VIDEO, EDITA);
    expect(botao("Ver 2 vídeos")).toHaveStyle({ backgroundColor: cores.azulClaro });
  });
});

describe("do passo 1 em diante é o Voltar", () => {
  it("o segundo toque de quem voltou ao início não abre a folha", async () => {
    await abrir(COM_VIDEO);
    await tocar("Primeiro passo");
    await respirar();
    expect(ha(/^Ver \d/)).toBe(false);
    await fireEvent.press(botao("Voltar um passo"));
    await fireEvent.press(botao("Ver 2 vídeos"));
    expect(folha()).toBeNull();
    await respirar();
    await fireEvent.press(botao("Ver 2 vídeos"));
    expect(folha()).toBeOnTheScreen();
  });

  it("nem leva a Detalhes", async () => {
    await abrir(TATICA, { editavel: true });
    await tocar("Primeiro passo");
    await respirar();
    await fireEvent.press(botao("Voltar um passo"));
    await fireEvent.press(botao(/^Pôr/));
    expect(router.push).not.toHaveBeenCalled();
    await respirar();
    await fireEvent.press(botao(/^Pôr/));
    expect(router.push).toHaveBeenCalledWith("/tatica/paralela/detalhes?abrir=videos");
  });

  it("pelo teclado, voltar ao início leva o foco ao botão principal", async () => {
    await abrir(COM_VIDEO);
    await tocar("Primeiro passo");
    await respirar();
    await teclar(botao("Voltar um passo"), "Enter");
    await apertar(botao("Voltar um passo"));
    expect(emFoco()).toBe("Primeiro passo");
  });
});

describe("a folha “Antes de começar”", () => {
  it("mostra a orientação com as linhas dela, e cada vídeo com o nome e o site", async () => {
    await abrir({ ...COM_VIDEO, texto: "Sem pressa.\n\nEspere o D." });
    await tocar("Ver 2 vídeos e a orientação");
    expect(screen.getByText("Orientação para a equipe")).toBeOnTheScreen();
    expect(screen.getByText("Sem pressa.\n\nEspere o D.")).toBeOnTheScreen();
    const nomes = screen.getAllByText(/^(Final|Vídeo \d|Abre no .*)$/);
    expect(nomes.map((este) => este.children.join(""))).toEqual([
      "Final",
      "Abre no YouTube",
      "Vídeo 2",
      "Abre no Vimeo",
    ]);
    expect(ha(/^Mudar/)).toBe(false);
  });

  it("só com vídeo, não fala de orientação", async () => {
    await abrir(COM_VIDEO);
    await tocar("Ver 2 vídeos");
    expect(screen.queryByText("Orientação para a equipe")).toBeNull();
  });

  it("quem edita vai a Detalhes, com a variante e o treino de onde veio", async () => {
    await abrir(COM_VIDEO, { editavel: true, origem: { treino: "t1" } });
    await tocar("Ver 2 vídeos");
    await respirar();
    await tocar("Mudar vídeos e orientação");
    expect(router.push).toHaveBeenCalledWith("/tatica/paralela/detalhes?treino=t1");
    expect(folha()).toBeNull();
  });

  it("o toque que a abriu não vale também para o botão que nasce debaixo dele", async () => {
    await abrir(COM_VIDEO, { editavel: true });
    await fireEvent.press(botao("Ver 2 vídeos"));
    await fireEvent.press(botao("Mudar vídeos e orientação"));
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("tática sem passos", () => {
  it("com vídeo, diz que ele mostra, e o botão fica ao lado de Editar na quadra", async () => {
    await abrir(semPassos({ ...TATICA, videos: [VIDEOS[0]!] }), { editavel: true });
    expect(screen.getByText("O vídeo mostra como ela funciona.")).toBeOnTheScreen();
    const irmaos = botao("Ver vídeo").parent!.children;
    expect(irmaos).toEqual([botao("Ver vídeo"), botao("Editar na quadra")]);
  });

  it("com mais de um, fala deles", async () => {
    await abrir(semPassos(COM_VIDEO));
    expect(screen.getByText("Os vídeos mostram como ela funciona.")).toBeOnTheScreen();
  });

  it("quem não edita vê só o botão", async () => {
    await abrir(semPassos(COM_TEXTO));
    expect(ha("Editar na quadra")).toBe(false);
    await tocar(/^Dicas/);
    expect(screen.getByText("Sem pressa.")).toBeOnTheScreen();
  });

  it("sem nada para ver, é a de antes", async () => {
    await abrir(semPassos(TATICA), { editavel: true });
    expect(screen.getByText("Abra na quadra para montar a movimentação.")).toBeOnTheScreen();
    expect(ha(/vídeo/i)).toBe(false);
  });
});
