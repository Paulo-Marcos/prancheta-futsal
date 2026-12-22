import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { AppState } from "react-native";
import { escreverLink } from "@/dominio/link/link";
import { criarTatica } from "@/dominio/tatica/criar";

/** O que a pessoa marca nas táticas, com as telas, o roteador e o aparelho de verdade. */

const MINHA = criarTatica({ id: "minha", nome: "Saída nossa", tipo: "Rotação", formacao: "3-1" });
const guardado = (chave: string) => AsyncStorage.getItem(chave);

let pagina: Awaited<ReturnType<typeof renderRouter>>;
const endereco = () => pagina.getPathnameWithParams();
async function abrir(initialUrl: string) {
  pagina = await renderRouter("./app", { initialUrl });
  await act(async () => jest.advanceTimersByTime(1000));
}
/** Um toque sem pressa: nunca é o eco do anterior. */
async function tocar(name: string | RegExp, papel: "button" | "switch" | "radio" = "button") {
  await act(async () => jest.advanceTimersByTime(1000));
  await fireEvent.press((await screen.findAllByRole(papel, { name })).at(-1)!);
  await act(async () => jest.advanceTimersByTime(1000));
}
/** Com o painel aberto, a tela segura a saída: primeiro ele fecha. */
async function voltarParaALista() {
  await tocar("Fechar");
  await act(() => router.back());
}
const chave = async () => (await screen.findAllByRole("switch", { name: "Já estudei" })).at(-1)!;

/** O cartão de uma tática na lista, com tudo o que ele diz. */
const cartao = (nome: string) => within(screen.getByText(nome).parent!);

/** Mudar em outra aba é mexer no aparelho sem esta tela saber; voltar a ela é ficar visível. */
const escutas = jest.mocked(AppState.addEventListener);
async function voltarDaOutraAba() {
  await act(async () => {
    for (const [evento, avisar] of escutas.mock.calls) if (evento === "change") avisar("active");
  });
}

beforeEach(async () => {
  jest.useFakeTimers();
  escutas.mockClear();
  await AsyncStorage.clear();
  await AsyncStorage.setItem("prancheta:tatica:minha", JSON.stringify(MINHA));
});
afterEach(() => jest.useRealTimers());

describe("já estudei", () => {
  it.each([
    ["de exemplo", "diagonal", "Diagonal"],
    ["da pessoa", "minha", "Saída nossa"],
  ])("a %s marcada em Opções aparece na lista, e desmarcada sai", async (_, id, nome) => {
    await abrir("/");
    expect(screen.queryByText("Já estudei")).toBeNull();
    await act(() => router.push(`/tatica/${id}`));
    await tocar(/^Opções/);
    await tocar("Já estudei", "switch");
    expect(await chave()).toBeChecked();
    expect(await guardado(`prancheta:estudo:${id}`)).not.toBeNull();
    await voltarParaALista();
    expect(cartao(nome).getByText("Já estudei")).toBeOnTheScreen();
    await act(() => router.push(`/tatica/${id}`));
    await tocar(/^Opções/);
    expect(await chave()).toBeChecked();
    await tocar("Já estudei", "switch");
    expect(await guardado(`prancheta:estudo:${id}`)).toBeNull();
    await voltarParaALista();
    expect(screen.queryByText("Já estudei")).toBeNull();
  });

  it("não entra na tática, no link nem na cópia", async () => {
    const [tatica, link] = [await guardado("prancheta:tatica:minha"), escreverLink(MINHA)];
    await AsyncStorage.setItem("prancheta:estudo:diagonal", "");
    await abrir("/tatica/minha");
    await tocar(/^Opções/);
    await tocar("Já estudei", "switch");
    expect(await guardado("prancheta:tatica:minha")).toBe(tatica);
    expect(escreverLink(JSON.parse(tatica!))).toBe(link);
    await act(() => router.push("/criar/quadra?copiar=diagonal"));
    await tocar("Concluir");
    expect(endereco()).toMatch(/^\/tatica\/\w+-\w+/);
    await tocar(/^Opções/);
    expect(await chave()).not.toBeChecked();
  });

  it("a recebida só se marca depois de guardada", async () => {
    await abrir(escreverLink({ ...MINHA, id: "de-fora", nome: "De fora" }));
    await tocar(/^Opções/);
    expect(screen.queryByRole("switch")).toBeNull();
    await tocar(/^Guardar/);
    await tocar(/^Opções/);
    expect(await chave()).not.toBeChecked();
  });

  it("a marca feita em outra aba aparece ao voltar para esta", async () => {
    await abrir("/");
    await AsyncStorage.setItem("prancheta:estudo:diagonal", "");
    await voltarDaOutraAba();
    expect(cartao("Diagonal").getByText("Já estudei")).toBeOnTheScreen();
  });
});

it("editar em uma aba não é interrompido pelo que muda em outra", async () => {
  await abrir("/tatica/minha/detalhes");
  await fireEvent.changeText(await screen.findByLabelText(/^Nome/), "Outro nome");
  await AsyncStorage.removeItem("prancheta:tatica:minha");
  await voltarDaOutraAba();
  expect(screen.getByLabelText(/^Nome/)).toHaveDisplayValue("Outro nome");
});
