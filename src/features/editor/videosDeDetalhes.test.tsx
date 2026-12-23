import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Dimensions, TextInput, View } from "react-native";
import { agruparTipos } from "@/dominio/tatica/tipos";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Video } from "@/dominio/tatica/videos";
import { passarOEco, TATICA } from "./editorDeTeste";
import { saida } from "./rotasDeTeste";
import { TelaDeDetalhes } from "./TelaDeDetalhes";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./rotasDeTeste")>("./rotasDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const FINAL: Video = { url: "https://youtu.be/a", nome: "Final" };
const REEL: Video = { url: "https://www.instagram.com/reel/b/" };
const cinco: Video[] = [
  FINAL,
  REEL,
  ...["c", "d", "e"].map((v) => ({ url: `https://youtu.be/${v}` })),
];

const aoSalvar = jest.fn<Promise<boolean>, [Tatica]>();
const botao = (name: string | RegExp) => screen.getByRole("button", { name });
const ha = (name: string | RegExp) => screen.queryByRole("button", { name }) !== null;
const encostar = (name: string | RegExp) => fireEvent.press(botao(name));
/** Uma pessoa sem pressa: o eco do toque de antes já passou. */
async function tocar(name: string | RegExp) {
  passarOEco();
  await encostar(name);
}
const escrever = (nome: RegExp, texto: string) =>
  fireEvent.changeText(screen.getByLabelText(nome), texto);
const voltar = () => act(async () => saida.tentar({ repeat: saida.repetir }));

async function abrir(videos?: Video[], resto = {}) {
  await render(
    <TelaDeDetalhes
      tatica={{ ...TATICA, ...(videos && { videos }) }}
      grupos={agruparTipos([])}
      aoCriarTipo={async () => true}
      volta={{ para: "/", nome: "Voltar" }}
      aoSalvar={aoSalvar}
      aoConcluir={jest.fn()}
      {...resto}
    />,
  );
}
async function colar(link: string, nome = "") {
  await escrever(/^Link do vídeo/, link);
  await escrever(/^Nome \(opcional\)/, nome);
  await tocar(/^(Pôr|Mudar) vídeo$/);
}
/** O que vai para o aparelho. */
async function salvos() {
  await tocar("Salvar tática");
  return aoSalvar.mock.lastCall![0].videos;
}

beforeEach(() => {
  aoSalvar.mockReset().mockResolvedValue(true);
  saida.repetir.mockClear();
});
afterEach(() => jest.restoreAllMocks());

describe("o campo", () => {
  it.each([
    [undefined, "Colar link de vídeo", "Colar link de vídeo"],
    [[FINAL], "Vídeos: 1. Mudar", "1 vídeo"],
    [cinco, "Vídeos: 5. Mudar", "5 vídeos"],
  ])("diz quantos são", async (videos, rotulo, texto) => {
    await abrir(videos);
    expect(botao(rotulo)).toHaveTextContent(texto);
  });

  it("sem nenhum vai direto a colar; com algum, à lista", async () => {
    await abrir();
    await tocar("Colar link de vídeo");
    expect(screen.getByLabelText("Link do vídeo")).toBeOnTheScreen();
    await screen.unmount();
    await abrir([FINAL]);
    await tocar("Vídeos: 1. Mudar");
    expect(botao("Tirar Final")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Link do vídeo")).toBeNull();
  });

  it("vindo de “+ Vídeo”, a folha já está aberta e o campo do link tem o foco", async () => {
    const focar = jest.spyOn(TextInput.prototype as unknown as { focus: () => void }, "focus");
    await abrir(undefined, { abrirNosVideos: true });
    expect(screen.getByLabelText("Link do vídeo")).toBeOnTheScreen();
    expect(focar).toHaveBeenCalled();
  });

  it("na equipe não aparece", async () => {
    await abrir(undefined, { abrirNosVideos: true, semVideo: true });
    expect(screen.queryByText("Vídeos (opcional)")).toBeNull();
    expect(screen.queryByLabelText("Link do vídeo")).toBeNull();
  });
});

describe("colar", () => {
  it("põe o vídeo com nome, e só grava ao salvar", async () => {
    await abrir();
    await tocar("Colar link de vídeo");
    await colar("Olha:  http://youtu.be/a?si=x  👏", "  Final ");
    expect(ha("Vídeos: 1. Mudar")).toBe(true);
    expect(aoSalvar).not.toHaveBeenCalled();
    expect(await salvos()).toEqual([FINAL]);
  });

  it.each([
    ["", "Cole o link do vídeo."],
    ["que golaço", "Isto não é um link. Copie o link do vídeo e cole aqui."],
    [
      "https://meusite.com/video",
      "Este site não vale. Use YouTube, Instagram, TikTok, Facebook, Vimeo, Google Drive ou Google Fotos.",
    ],
    [
      "https://www.youtube.com/redirect?q=meusite.com",
      "Este link não abre um vídeo. Copie o link do próprio vídeo.",
    ],
    [
      `https://youtu.be/${"a".repeat(400)}`,
      "Este link é comprido demais. No site, use Compartilhar e copie o link de lá.",
    ],
    [FINAL.url, "Este vídeo já está na lista."],
    ["https://YouTu.be/a?si=outro", "Este vídeo já está na lista."],
  ])("%j: diz por que não vale, e o aviso some ao escrever", async (link, erro) => {
    await abrir([FINAL]);
    await tocar("Vídeos: 1. Mudar");
    await tocar("Colar link de vídeo");
    const AJUDA = /^Vale YouTube, .* e Google Fotos\.$/;
    expect(screen.getByText(AJUDA)).toBeOnTheScreen();
    await colar(link);
    expect(screen.getByRole("alert")).toHaveTextContent(erro);
    expect(screen.queryByText(AJUDA)).toBeNull();
    await escrever(/^Link do vídeo/, "https://vimeo.com/1");
    expect(screen.queryByRole("alert")).toBeNull();
    await tocar("Pôr vídeo");
    // Quem veio da lista volta a ela.
    expect(botao("Tirar Vídeo 2")).toBeOnTheScreen();
  });

  it("o toque duplo que abre a folha não a envia, e o que põe o vídeo não salva a tática", async () => {
    await abrir();
    passarOEco();
    await encostar("Colar link de vídeo");
    await encostar("Pôr vídeo");
    expect(screen.queryByRole("alert")).toBeNull();
    await colar(FINAL.url);
    await encostar("Salvar tática");
    expect(aoSalvar).not.toHaveBeenCalled();
    expect(await salvos()).toEqual([{ url: FINAL.url }]);
  });
});

describe("a lista", () => {
  it("diz o nome e o site de cada um", async () => {
    await abrir([FINAL, REEL]);
    await tocar("Vídeos: 2. Mudar");
    for (const texto of ["Final", "YouTube", "Vídeo 2", "Instagram"]) {
      expect(screen.getByText(texto)).toBeOnTheScreen();
    }
  });

  it("muda o link e o nome de um, no lugar dele", async () => {
    await abrir([FINAL, REEL]);
    await tocar("Vídeos: 2. Mudar");
    await tocar("Mudar Final");
    expect(screen.getByLabelText("Link do vídeo").props.value).toBe(FINAL.url);
    expect(screen.getByLabelText("Nome (opcional)").props.value).toBe("Final");
    // Só o nome: o link dele mesmo não conta como repetido.
    await colar(FINAL.url, "Semifinal");
    await tocar("Mudar Semifinal");
    await colar("https://vimeo.com/1", "");
    await tocar("Fechar");
    expect(await salvos()).toEqual([{ url: "https://vimeo.com/1" }, REEL]);
  });

  it("cinco é o máximo: o botão dá lugar a dizer isso, e volta quando um sai", async () => {
    await abrir(cinco);
    await tocar("Vídeos: 5. Mudar");
    const CHEIO = "Cabem 5 vídeos por tática. Tire um para pôr outro.";
    expect(screen.getByText(CHEIO)).toBeOnTheScreen();
    expect(ha("Colar link de vídeo")).toBe(false);
    await tocar("Tirar Vídeo 2");
    expect(screen.queryByText(CHEIO)).toBeNull();
    const focado = jest.mocked(View.prototype.focus).mock.contexts.at(-1);
    expect((focado as { props: { role?: string } }).props.role).toBe("button");
    await tocar("Fechar");
    expect(await salvos()).toEqual(cinco.filter((video) => video !== REEL));
  });

  it("um toque duplo tira um só, e sem nenhum o campo volta ao começo", async () => {
    await abrir([FINAL, REEL]);
    await tocar("Vídeos: 2. Mudar");
    await tocar("Tirar Final");
    await encostar("Tirar Vídeo 1");
    expect(ha("Tirar Vídeo 1")).toBe(true);
    await tocar("Tirar Vídeo 1");
    expect(screen.getByText("Nenhum vídeo nesta tática.")).toBeOnTheScreen();
    await tocar("Fechar");
    expect(ha("Colar link de vídeo")).toBe(true);
    expect(await salvos()).toBeUndefined();
  });
});

describe("voltar", () => {
  it("fecha uma folha por vez, e o que mudou nos vídeos segura a saída", async () => {
    await abrir([FINAL]);
    expect(saida.segura).toBe(false);
    await tocar("Vídeos: 1. Mudar");
    expect(saida.segura).toBe(true);
    await tocar("Colar link de vídeo");
    await voltar();
    expect(botao("Tirar Final")).toBeOnTheScreen();
    await voltar();
    expect(ha("Tirar Final")).toBe(false);
    expect(saida.segura).toBe(false);
    await tocar("Vídeos: 1. Mudar");
    await tocar("Tirar Final");
    await tocar("Fechar");
    expect(saida.segura).toBe(true);
    await voltar();
    expect(screen.getByText("As mudanças em Roda ainda não foram salvas.")).toBeOnTheScreen();
  });
});

it.each([
  [664, 100],
  [560, 72],
])("com %d de altura, a orientação tem %d: os cinco campos cabem", async (height, alto) => {
  const medida = { width: 360, height, scale: 1, fontScale: 1 };
  jest.spyOn(Dimensions, "get").mockReturnValue(medida);
  await abrir();
  expect(screen.getByLabelText("Orientação para a equipe")).toHaveStyle({ height: alto });
});
