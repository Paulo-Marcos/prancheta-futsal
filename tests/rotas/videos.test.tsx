import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { Linking } from "react-native";
import { escreverLink } from "@/dominio/link/link";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Video } from "@/dominio/tatica/videos";
import { TATICA } from "@/features/editor/editorDeTeste";

/** O vídeo e a orientação, de Detalhes até a tela de quem estuda. Com o roteador e o aparelho de verdade. */

const FINAL: Video = { url: "https://youtu.be/dQw4w9WgXcQ", nome: "Final" };
const REEL: Video = { url: "https://www.instagram.com/reel/C1a2b3/" };
const MINHA: Tatica = { ...TATICA, id: "minha", nome: "Minha" };
const COM_VIDEOS: Tatica = { ...MINHA, texto: "Sem pressa.", videos: [FINAL, REEL] };

let pagina: Awaited<ReturnType<typeof renderRouter>>;
const endereco = () => pagina.getPathnameWithParams();
const passar = () => act(async () => jest.advanceTimersByTime(1000));
async function abrir(initialUrl: string) {
  pagina = await renderRouter("./app", { initialUrl });
  await passar();
}
async function tocar(name: string | RegExp, papel: "button" | "link" = "button") {
  await passar();
  await fireEvent.press((await screen.findAllByRole(papel, { name })).at(-1)!);
  await passar();
}
const ha = (name: string | RegExp) => screen.queryAllByRole("button", { name }).length > 0;
const escrever = (nome: string | RegExp, texto: string) =>
  fireEvent.changeText(screen.getAllByLabelText(nome).at(-1)!, texto);
const plantar = (tatica: { id: string; [campo: string]: unknown }) =>
  AsyncStorage.setItem(`prancheta:tatica:${tatica.id}`, JSON.stringify(tatica));
const guardada = async (id = "minha") =>
  JSON.parse((await AsyncStorage.getItem(`prancheta:tatica:${id}`))!) as Tatica;
const aberta = () => guardada(pagina.getPathname().split("/")[2]);

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  await plantar(MINHA);
});
afterEach(() => jest.useRealTimers());

it("a orientação escrita em Detalhes aparece para quem abre a tática", async () => {
  await abrir("/tatica/minha/detalhes");
  await escrever(/^Orientação/, "Sem pressa.\nEspere o D.");
  await tocar("Salvar tática");
  expect(endereco()).toBe("/tatica/minha");
  await tocar(/Dicas/);
  expect(screen.getByText("Sem pressa.\nEspere o D.")).toBeOnTheScreen();
});

it("do “+ Vídeo” ao vídeo na tela, com a mensagem inteira colada", async () => {
  await abrir("/tatica/minha?variante=variante-1&treino=t1");
  await tocar("Pôr vídeo ou orientação");
  expect(endereco()).toBe("/tatica/minha/detalhes?variante=variante-1&treino=t1&abrir=videos");
  await escrever("Link do vídeo", `Olha isso: http://youtu.be/dQw4w9WgXcQ?si=Zx1 Treina hoje!`);
  await escrever("Nome (opcional)", "Final");
  await tocar("Pôr vídeo");
  expect(await guardada()).toEqual(MINHA);
  await tocar("Salvar tática");
  expect(await guardada()).toEqual({ ...MINHA, videos: [FINAL] });
  expect(endereco()).toBe("/tatica/minha?variante=variante-1&treino=t1");
  await tocar("Ver vídeo");
  expect(screen.getByText("Abre no YouTube")).toBeOnTheScreen();
});

it("voltar fecha a folha antes de sair, e não perde o vídeo posto sem perguntar", async () => {
  await abrir("/");
  await act(() => router.push("/tatica/minha"));
  await tocar("Pôr vídeo ou orientação");
  await act(() => router.back());
  expect(screen.queryByLabelText("Link do vídeo")).toBeNull();
  expect(endereco()).toMatch(/detalhes/);
  await tocar("Colar link de vídeo");
  await escrever("Link do vídeo", FINAL.url);
  await tocar("Pôr vídeo");
  await act(() => router.back());
  expect(endereco()).toMatch(/detalhes/);
  expect(screen.getByText("As mudanças em Minha ainda não foram salvas.")).toBeOnTheScreen();
});

it("a folha mostra o que há e leva a mudar; voltar a fecha sem sair da tática", async () => {
  await plantar(COM_VIDEOS);
  await abrir("/");
  await act(() => router.push("/tatica/minha"));
  await tocar("Ver 2 vídeos e a orientação");
  expect(screen.getByText("Sem pressa.")).toBeOnTheScreen();
  expect(screen.getByText("Vídeo 2")).toBeOnTheScreen();
  await act(() => router.back());
  expect(screen.queryByText("Antes de começar")).toBeNull();
  expect(endereco()).toBe("/tatica/minha");
  await tocar("Ver 2 vídeos e a orientação");
  await tocar("Mudar vídeos e orientação");
  expect(endereco()).toBe("/tatica/minha/detalhes");
  expect(ha("Vídeos: 2. Mudar")).toBe(true);
});

it("o vídeo abre fora do app, e só com o toque: o segundo de um toque duplo não o abre", async () => {
  const sair = jest.spyOn(Linking, "openURL").mockResolvedValue();
  await plantar(COM_VIDEOS);
  await abrir("/tatica/minha");
  await tocar("Ver 2 vídeos e a orientação");
  expect(sair).not.toHaveBeenCalled();
  // Na web é outra aba, que não enxerga esta nem de onde veio.
  expect(screen.getByRole("link", { name: /^Vídeo 2/ }).props.hrefAttrs).toEqual({
    target: "_blank",
    rel: "noopener noreferrer",
  });
  await tocar(/^Vídeo 2/, "link");
  expect(sair.mock.calls).toEqual([[REEL.url]]);
  expect(endereco()).toBe("/tatica/minha");
  await tocar("Fechar");
  await passar();
  await fireEvent.press(screen.getByRole("button", { name: "Ver 2 vídeos e a orientação" }));
  const toque = {
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
  };
  await fireEvent.press(screen.getByRole("link", { name: /^Final/ }), toque);
  expect(sair).toHaveBeenCalledTimes(1);
});

describe("nada do que se faz com a tática perde os vídeos", () => {
  beforeEach(() => plantar(COM_VIDEOS));

  it("mudar outro campo em Detalhes", async () => {
    await abrir("/tatica/minha/detalhes");
    await escrever("Nome", "Outra");
    await tocar("Salvar tática");
    expect(await guardada()).toEqual({ ...COM_VIDEOS, nome: "Outra" });
  });

  it("editar na quadra", async () => {
    await abrir("/tatica/minha/editar");
    await tocar("Próximo passo");
    await tocar("Mais opções do passo");
    await tocar("Apagar este passo");
    await tocar("Concluir");
    const { variantes, videos } = await guardada();
    expect(variantes[0].desenho.passos).toHaveLength(1);
    expect(videos).toEqual([FINAL, REEL]);
  });

  it("arquivar", async () => {
    await abrir("/tatica/minha");
    await tocar(/^Opções/);
    await tocar("Arquivar");
    await tocar("Arquivar");
    expect(await AsyncStorage.getItem("prancheta:arquivada:minha")).not.toBeNull();
    expect(await guardada()).toEqual(COM_VIDEOS);
  });

  it("receber por link: vê antes de guardar, guarda com eles, e abrir de novo leva à guardada", async () => {
    const link = escreverLink({ ...COM_VIDEOS, id: "de-fora", nome: "De fora" });
    await abrir(link);
    await tocar("Só ver");
    await tocar("Ver 2 vídeos e a orientação");
    expect(screen.getByText("Abre no Instagram")).toBeOnTheScreen();
    expect(ha(/^Mudar/)).toBe(false);
    await tocar("Fechar");
    await tocar(/^Opções/);
    await tocar(/^Guardar/);
    expect(await aberta()).toMatchObject({ nome: "De fora", videos: [FINAL, REEL] });
    const guardadaEm = endereco();
    await screen.unmount();
    await abrir(link);
    expect(endereco()).toBe(guardadaEm);
  });

  it("a que ela tem sem os vídeos não é a mesma: oferece a cópia", async () => {
    await plantar(MINHA);
    await abrir(escreverLink(COM_VIDEOS));
    expect(screen.getByText("Você já tem esta tática")).toBeOnTheScreen();
    await tocar("Guardar como cópia");
    expect(await aberta()).toMatchObject({ nome: "Minha (cópia)", videos: [FINAL, REEL] });
  });
});

it("vídeo estragado no aparelho não faz a tática sumir, nem o app sair por ele", async () => {
  await plantar({ ...MINHA, videos: [{ url: "javascript:alert(1)", nome: "Ruim" }, FINAL, 7] });
  await plantar({ ...MINHA, id: "outra", nome: "Outra", videos: "estragou" });
  await abrir("/");
  expect(screen.getByText("Minha")).toBeOnTheScreen();
  expect(screen.getByText("Outra")).toBeOnTheScreen();
  await act(() => router.push("/tatica/minha"));
  await tocar("Ver vídeo");
  expect(screen.getAllByRole("link", { name: /Abre no/ })).toHaveLength(1);
  expect(screen.queryByText("Ruim")).toBeNull();
});
