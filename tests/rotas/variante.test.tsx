import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TATICA } from "@/features/editor/editorDeTeste";

/** Quem abre uma variante edita essa variante, e volta para ela. Com o roteador de verdade. */

const [principal] = TATICA.variantes;
const naAla = { ...principal, id: "variante-2", nome: "Na ala" };
const MINHA: Tatica = { ...TATICA, id: "minha", nome: "Minha", variantes: [principal, naAla] };

let pagina: Awaited<ReturnType<typeof renderRouter>>;
const endereco = () => pagina.getPathnameWithParams();
const guardar = (tatica: Tatica) =>
  AsyncStorage.setItem(`prancheta:tatica:${tatica.id}`, JSON.stringify(tatica));
const guardada = async (): Promise<Tatica> =>
  JSON.parse((await AsyncStorage.getItem("prancheta:tatica:minha"))!);
async function abrir(initialUrl: string) {
  pagina = await renderRouter("./app", { initialUrl });
}
async function tocar(name: string | RegExp, papel: "button" | "radio" = "button") {
  await act(() => jest.advanceTimersByTime(1000));
  await fireEvent.press((await screen.findAllByRole(papel, { name })).at(-1)!);
}
const editorEm = (tatica: string, variante: string) =>
  screen.findByRole("button", { name: `${tatica}, variante ${variante}. Trocar` });
async function esperarNaTatica(variante: string) {
  await tocar(/opções/i);
  const escolha = await screen.findAllByRole("radio", { name: new RegExp(`^${variante}`) });
  expect(escolha.at(-1)).toBeChecked();
}

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  await guardar(MINHA);
});
afterEach(() => jest.useRealTimers());

describe("editar na quadra", () => {
  it("vindo do treino, abre na variante do endereço, muda só ela e volta para ela", async () => {
    await abrir("/tatica/minha?variante=variante-2&treino=t1");
    await tocar(/opções/i);
    await tocar(/^Editar na quadra/);
    expect(await editorEm("Minha", "Na ala")).toBeOnTheScreen();
    await tocar("Passo 1");
    await fireEvent.changeText(screen.getByLabelText("O que acontece neste passo"), "Só na ala.");
    await tocar("Concluir");
    expect(endereco()).toBe("/tatica/minha?variante=variante-2&treino=t1");
    expect(screen.getByLabelText("Voltar para o treino")).toBeOnTheScreen();
    await esperarNaTatica("Na ala");
    const { variantes } = await guardada();
    expect(variantes[0]).toEqual(principal);
    expect(variantes[1]!.desenho.passos[0]!.texto).toBe("Só na ala.");
  });

  it("abre na que se escolheu na tela, mesmo que o endereço diga outra", async () => {
    await abrir("/treinos/t1");
    await act(() => router.push("/tatica/minha?variante=variante-1&treino=t1"));
    await tocar(/opções/i);
    await tocar(/^Na ala/, "radio");
    await tocar(/^Editar na quadra/);
    expect(await editorEm("Minha", "Na ala")).toBeOnTheScreen();
    await tocar("Concluir");
    expect(endereco()).toBe("/tatica/minha?variante=variante-2&treino=t1");
    // A tática não fica duas vezes na pilha: um voltar já leva ao treino.
    await act(() => router.back());
    expect(endereco()).toBe("/treinos/t1");
  });

  it("editar detalhes também volta para a que se escolheu na tela", async () => {
    await abrir("/tatica/minha?treino=t1");
    await tocar(/opções/i);
    await tocar(/^Na ala/, "radio");
    await tocar(/^Editar detalhes/);
    expect(endereco()).toBe("/tatica/minha/detalhes?variante=variante-2&treino=t1");
  });

  it("abre na variante sem passos, pelo botão dela", async () => {
    const vazia = { ...naAla, desenho: { ...naAla.desenho, passos: [] } };
    await guardar({ ...MINHA, variantes: [principal, vazia] });
    await abrir("/tatica/minha?variante=variante-2");
    await tocar("Editar na quadra");
    expect(await editorEm("Minha", "Na ala")).toBeOnTheScreen();
  });

  it.each(["", "?variante=sumiu"])("com o endereço em “%s”, abre na principal", async (query) => {
    await abrir(`/tatica/minha/editar${query}`);
    expect(await editorEm("Minha", "Principal")).toBeOnTheScreen();
    await tocar("Concluir");
    await esperarNaTatica("Principal");
  });
});

it("a cópia de uma tática de exemplo abre na variante que se via, e fica nela", async () => {
  await abrir("/tatica/escanteio-com-bloqueio?variante=bola-para-tras");
  await tocar(/opções/i);
  await tocar(/^Editar uma cópia/);
  expect(await editorEm("Escanteio com bloqueio (cópia)", "Bola para trás")).toBeOnTheScreen();
  await tocar("Concluir");
  expect(endereco()).toMatch(/^\/tatica\/[\w-]+\?variante=bola-para-tras$/);
  await esperarNaTatica("Bola para trás");
});
