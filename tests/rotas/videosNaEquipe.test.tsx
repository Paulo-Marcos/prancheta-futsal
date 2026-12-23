import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import type { Papel } from "@/dominio/equipe/papeis";
import { escreverLink } from "@/dominio/link/link";
import type { Tatica } from "@/dominio/tatica/tatica";
import { contarGravacao } from "@/infraestrutura/equipe/atualizar";
import { esquecerCopias } from "@/infraestrutura/equipe/copiasSemLugar";
import { montarServidor, montarTatica } from "./servidorDeMentira";
// Ao carregar, o app liga o servidor de verdade: depois disso, vale o de mentira.
import "../../app/_layout";

/** O banco ainda não guarda vídeo: na equipe não se oferece pôr, e quem leva um não o perde sem saber. */

jest.mock("@/infraestrutura/equipe/configuracao", () => ({ EQUIPE_LIGADA: true }));
jest.mock("@/infraestrutura/aparelho/conviteDeInstalar", () => ({
  cabeConvidarParaInstalar: jest.fn(async () => false),
  dispensarConviteDeInstalar: jest.fn(),
}));
// Sem o endereço do banco, o app não tem de onde trazer as telas. As que se abrem aqui não são delas.
jest.mock("@/features/equipe/buscarTelas", () => ({
  buscarTelas: async () => ({ TelaDeEquipe: () => null }),
}));

const passar = (ms = 1000) => act(async () => jest.advanceTimersByTime(ms));
async function abrir(initialUrl: string) {
  await renderRouter("./app", { initialUrl });
  await passar();
  await passar();
}
async function tocar(name: string | RegExp) {
  await passar();
  await fireEvent.press((await screen.findAllByRole("button", { name })).at(-1)!);
  await passar();
}
const ha = (name: string | RegExp) => screen.queryAllByRole("button", { name }).length > 0;

const COM_PASSO = (id: string, nome: string, resto: Partial<Tatica> = {}): Tatica => {
  const tatica = montarTatica(id, nome);
  const [{ desenho, ...principal }] = tatica.variantes;
  const passos = [{ texto: "Anda.", movimentos: {}, bola: desenho.inicio.bola }];
  return { ...tatica, variantes: [{ ...principal, desenho: { ...desenho, passos } }], ...resto };
};
const VIDEOS = [{ url: "https://youtu.be/dQw4w9WgXcQ", nome: "Final" }];
const plantar = (tatica: Tatica) =>
  AsyncStorage.setItem(`prancheta:tatica:${tatica.id}`, JSON.stringify(tatica));

async function comEquipe(papel: Papel, tatica = COM_PASSO("a1", "Saída nossa")) {
  const servidor = montarServidor(papel);
  servidor.por(tatica);
  await servidor.entrar();
  return servidor;
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 21, 15) });
  esquecerCopias();
  contarGravacao();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

const COM_ORIENTACAO = COM_PASSO("a1", "Saída nossa", { texto: "Sem pressa." });

it("a orientação da equipe aparece para o atleta, que não a muda", async () => {
  await comEquipe("atleta", COM_ORIENTACAO);
  await abrir("/tatica/a1");
  await tocar(/^Dicas/);
  expect(screen.getByText("Sem pressa.")).toBeOnTheScreen();
  expect(ha(/^Mudar/)).toBe(false);
});

it("quem edita na equipe muda a orientação, e não vê onde pôr vídeo", async () => {
  await comEquipe("editor", COM_ORIENTACAO);
  await abrir("/tatica/a1");
  await tocar(/^Dicas/);
  expect(ha(/vídeo/i)).toBe(false);
  await tocar("Mudar orientação");
  expect(screen.getByLabelText("Orientação para a equipe").props.value).toBe("Sem pressa.");
  expect(screen.queryByText("Vídeos (opcional)")).toBeNull();
});

it("sem orientação, o início da equipe é o de antes, e o endereço não abre a folha de colar", async () => {
  await comEquipe("dono");
  await abrir("/tatica/a1");
  expect(ha(/vídeo/i)).toBe(false);
  expect(ha("Voltar um passo")).toBe(true);
  await screen.unmount();
  await abrir("/tatica/a1/detalhes?abrir=videos");
  expect(screen.queryByLabelText("Link do vídeo")).toBeNull();
});

describe("levar", () => {
  const AVISO = /Os vídeos ainda não vão: eles ficam só neste celular\./;

  it("com vídeo, diz antes que ele não vai, e a do celular continua com ele", async () => {
    const { estado } = await comEquipe("dono");
    const minha = COM_PASSO("m1", "Só minha", { texto: "Calma.", videos: VIDEOS });
    await plantar(minha);
    await abrir("/levar");
    expect(screen.getByText(AVISO)).toBeOnTheScreen();
    await tocar("Levar 1 tática");
    expect(screen.getByText("Pronto, a equipe já vê")).toBeOnTheScreen();
    const { videos: _, ...semVideos } = minha;
    expect(estado.gravadas).toEqual([{ documento: semVideos, revisao: null }]);
    expect(JSON.parse((await AsyncStorage.getItem("prancheta:tatica:m1"))!)).toEqual(minha);
  });

  it("sem vídeo no que está marcado, não diz nada", async () => {
    await comEquipe("dono");
    await plantar(COM_PASSO("m1", "Com vídeo", { videos: VIDEOS }));
    await plantar(COM_PASSO("m2", "Sem vídeo"));
    await abrir("/levar");
    expect(screen.getByText(AVISO)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("checkbox", { name: /^Com vídeo/ }));
    expect(screen.queryByText(AVISO)).toBeNull();
  });
});

describe("recebida por link com vídeo", () => {
  const LINK = escreverLink(COM_PASSO("x", "Do link", { videos: VIDEOS }));

  it("ao escolher onde guardar, diz que a equipe fica sem os vídeos", async () => {
    const { estado } = await comEquipe("editor");
    await abrir(LINK);
    await tocar("Guardar");
    expect(screen.getByText("A equipe toda vê, mas sem os vídeos")).toBeOnTheScreen();
    await tocar(/^Leões/);
    expect(estado.gravadas).toHaveLength(1);
    expect(estado.gravadas[0]!.documento).not.toHaveProperty("videos");
    // Abrir o link outra vez e guardar no mesmo lugar não faz duas.
    await screen.unmount();
    await abrir(LINK);
    await tocar(/^Guardar/);
    await tocar(/^Leões/);
    expect(estado.gravadas).toHaveLength(1);
  });

  it("só no celular, guarda com eles", async () => {
    await comEquipe("editor");
    await abrir(LINK);
    await tocar("Guardar");
    await tocar(/^Só neste celular/);
    const [chave] = (await AsyncStorage.getAllKeys()).filter((c) => /^prancheta:tatica:/.test(c));
    expect(JSON.parse((await AsyncStorage.getItem(chave!))!).videos).toEqual(VIDEOS);
  });
});
