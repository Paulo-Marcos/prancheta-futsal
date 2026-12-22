import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, within } from "expo-router/testing-library";
import { AppState } from "react-native";
import { escreverLink } from "@/dominio/link/link";
import { criarTatica } from "@/dominio/tatica/criar";
import { cancelarTreino, type Treino } from "@/dominio/treino/treino";
import { TREINO as BASE } from "@/features/calendario/calendarioDeTeste";

/** O que a pessoa marca nas táticas, com as telas, o roteador e o aparelho de verdade. */

const MINHA = criarTatica({ id: "minha", nome: "Saída nossa", tipo: "Rotação", formacao: "3-1" });
const DIAGONAL = { id: "diagonal", nome: "Diagonal" };
const TREINO: Treino = {
  ...BASE,
  roteiro: [MINHA, DIAGONAL].map(({ id, nome }) => ({
    id: `item-${id}`,
    tipo: "tatica",
    minutos: 20,
    tatica: { id, nome },
    variante: { id: "variante-1", nome: "Principal" },
  })),
};
const plantarTreino = (treino: Treino) =>
  AsyncStorage.setItem(`prancheta:treino:${treino.id}`, JSON.stringify(treino));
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

describe("arquivar", () => {
  const NA_LISTA = "Para trazer de volta, abra o filtro e toque em Arquivadas.";
  async function abrirAFolha(endereco: string) {
    await abrir(endereco);
    await tocar(/^Opções/);
    await tocar("Arquivar");
    expect(await screen.findByText("Arquivar tática?")).toBeOnTheScreen();
  }

  it.each([
    ["de exemplo", "diagonal", "Diagonal"],
    ["da pessoa", "minha", "Saída nossa"],
  ])("a %s sai da lista e fica em Arquivadas, de onde volta", async (_, id, nome) => {
    const antes = await guardado(`prancheta:tatica:${id}`);
    await abrirAFolha(`/tatica/${id}`);
    expect(screen.getByText(`Ela sai da lista. ${NA_LISTA}`)).toBeOnTheScreen();
    await tocar("Arquivar");
    expect(endereco()).toBe("/");
    expect(await guardado(`prancheta:arquivada:${id}`)).not.toBeNull();
    expect(await guardado(`prancheta:tatica:${id}`)).toBe(antes);
    expect(screen.queryByText(nome)).toBeNull();

    await tocar(/^Filtrar/);
    await tocar("Arquivadas, 1 tática", "radio");
    await tocar("Fechar");
    expect(screen.getByText(nome)).toBeOnTheScreen();

    await act(() => router.push(`/tatica/${id}`));
    await tocar(/^Opções/);
    expect(screen.getByText("Arquivada")).toBeOnTheScreen();
    expect(screen.getByLabelText("Opções. Tática arquivada")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Arquivar" })).toBeNull();
    await tocar("Desarquivar");
    expect(await guardado(`prancheta:arquivada:${id}`)).toBeNull();
    expect(screen.queryByText("Arquivada")).toBeNull();
    expect(screen.queryByLabelText("Opções. Tática arquivada")).toBeNull();
    expect(screen.getByRole("button", { name: "Arquivar" })).toBeOnTheScreen();
    await voltarParaALista();
    expect(screen.getByText(nome)).toBeOnTheScreen();
  });

  it("a usada em treino diz que continua nele, não se apaga, e devolve ao treino", async () => {
    await plantarTreino(TREINO);
    await abrir("/treinos/t1");
    await act(() => router.push("/tatica/minha?treino=t1"));
    await tocar(/^Opções/);
    await tocar("Arquivar");
    expect(
      screen.getByText(`Ela sai da lista, mas continua abrindo pelos treinos. ${NA_LISTA}`),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Apagar para sempre" })).toBeNull();
    await tocar("Arquivar");
    expect(endereco()).toBe("/treinos/t1");
    expect(screen.getByText("Saída nossa")).toBeOnTheScreen();
    expect(JSON.parse((await guardado("prancheta:treino:t1"))!)).toEqual(TREINO);
    await act(() => router.push("/tatica/minha?treino=t1"));
    expect(await screen.findByRole("button", { name: /^Opções/ })).toBeOnTheScreen();
  });

  it("não se escolhe mais para o roteiro, e fica no treino em que já estava", async () => {
    await plantarTreino(TREINO);
    await AsyncStorage.multiSet([
      ["prancheta:arquivada:minha", ""],
      ["prancheta:arquivada:diagonal", ""],
    ]);
    await abrir("/treinos/t1/editar?etapa=roteiro");
    expect(screen.getByText("Saída nossa")).toBeOnTheScreen();
    expect(screen.getByText("Diagonal")).toBeOnTheScreen();
    await tocar(/tática/i);
    const lista = within(await screen.findByTestId("lista-de-taticas"));
    expect(lista.getByText("Escanteio com bloqueio")).toBeOnTheScreen();
    expect(lista.queryByText("Saída nossa")).toBeNull();
    expect(lista.queryByText("Diagonal")).toBeNull();
  });

  it("também não se escolhe para um treino novo", async () => {
    await AsyncStorage.setItem("prancheta:arquivada:diagonal", "1");
    await abrir("/treinos/novo");
    await fireEvent.changeText(await screen.findByLabelText("Foco do treino"), "Defesa");
    await fireEvent.changeText(screen.getByLabelText("Local"), "Quadra 2");
    await tocar("Montar o roteiro");
    await tocar("Colocar tática");
    const lista = within(await screen.findByTestId("lista-de-taticas"));
    expect(lista.getByText("Saída nossa")).toBeOnTheScreen();
    expect(lista.queryByText("Diagonal")).toBeNull();
  });

  it("não diz que arquivou se não gravou", async () => {
    await abrirAFolha("/tatica/minha");
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("bloqueado"));
    await tocar("Arquivar");
    expect(endereco()).toBe("/tatica/minha");
    expect(screen.getByRole("alert")).toHaveTextContent("O aparelho não guardou. Tente de novo.");
    await tocar("Arquivar");
    expect(endereco()).toBe("/");
  });

  it("o link de uma tática cuja original está arquivada abre a original, sem duplicar", async () => {
    await AsyncStorage.setItem("prancheta:arquivada:minha", "");
    await abrir(escreverLink(MINHA));
    expect(endereco()).toBe("/tatica/minha");
    const taticas = (await AsyncStorage.getAllKeys()).filter((c) => c.includes(":tatica:"));
    expect(taticas).toEqual(["prancheta:tatica:minha"]);
  });

  it("copiar uma pronta continua oferecendo a arquivada", async () => {
    await AsyncStorage.setItem("prancheta:arquivada:diagonal", "");
    await abrir("/criar/copiar");
    expect(screen.getByText("Diagonal")).toBeOnTheScreen();
  });

  it("a arquivada em outra aba some ao voltar para esta", async () => {
    await abrir("/");
    await AsyncStorage.setItem("prancheta:arquivada:diagonal", "");
    await voltarDaOutraAba();
    expect(screen.queryByText("Diagonal")).toBeNull();
  });

  it("voltar fecha a folha, depois o painel, e só então sai", async () => {
    await abrir("/");
    await act(() => router.push("/tatica/minha"));
    await tocar(/^Opções/);
    await tocar("Arquivar");
    await tocar("Apagar para sempre");
    const voltar = async () => {
      await act(() => router.back());
      await act(async () => jest.advanceTimersByTime(1000));
    };
    await voltar();
    expect(screen.queryByText("Apagar para sempre?")).toBeNull();
    expect(screen.getByText("Arquivar tática?")).toBeOnTheScreen();
    await voltar();
    expect(screen.queryByText("Arquivar tática?")).toBeNull();
    expect(screen.getByTestId("painel-lateral")).toBeOnTheScreen();
    await voltar();
    expect(screen.queryByTestId("painel-lateral")).toBeNull();
    expect(endereco()).toBe("/tatica/minha");
    await voltar();
    expect(endereco()).toBe("/");
  });
});

describe("apagar para sempre", () => {
  const apagar = () => screen.queryByRole("button", { name: "Apagar para sempre" });
  async function abrirAFolha(id = "minha") {
    await abrir(`/tatica/${id}`);
    await tocar(/^Opções/);
    await tocar("Arquivar");
    expect(await screen.findByText("Arquivar tática?")).toBeOnTheScreen();
  }

  it("pergunta outra vez, Voltar volta à folha, e apagar leva a tática e as marcas", async () => {
    await AsyncStorage.setItem("prancheta:estudo:minha", "1");
    await AsyncStorage.setItem("prancheta:estudo:diagonal", "");
    await abrirAFolha();
    await tocar("Apagar para sempre");
    expect(
      screen.getByText("“Saída nossa” e suas variantes somem deste celular. Não dá para desfazer."),
    ).toBeOnTheScreen();
    await tocar("Voltar");
    expect(screen.getByText("Arquivar tática?")).toBeOnTheScreen();
    expect(await guardado("prancheta:tatica:minha")).not.toBeNull();
    await tocar("Apagar para sempre");
    await tocar("Apagar para sempre");
    expect(endereco()).toBe("/");
    expect(screen.queryByText("Saída nossa")).toBeNull();
    expect(await AsyncStorage.getAllKeys()).toEqual(["prancheta:estudo:diagonal"]);
    await act(() => router.push("/tatica/minha"));
    expect(await screen.findByText("Esta tática não está aqui")).toBeOnTheScreen();
  });

  it("a de exemplo não se apaga", async () => {
    await abrirAFolha("diagonal");
    expect(apagar()).toBeNull();
  });

  it.each([
    ["num treino", JSON.stringify(TREINO)],
    ["num treino cancelado", JSON.stringify(cancelarTreino(TREINO))],
    ["talvez num treino danificado", "{quebrado"],
    ["talvez num treino de um app mais novo", JSON.stringify({ ...BASE, versao: 99 })],
  ])("não se oferece se ela está %s", async (_, valor) => {
    await AsyncStorage.setItem("prancheta:treino:t1", valor);
    await abrirAFolha();
    expect(apagar()).toBeNull();
  });

  it("se outra aba a pôs num treino depois da pergunta, não apaga e diz por quê", async () => {
    await abrirAFolha();
    await tocar("Apagar para sempre");
    await plantarTreino(TREINO);
    await tocar("Apagar para sempre");
    expect(endereco()).toBe("/tatica/minha");
    expect(await guardado("prancheta:tatica:minha")).not.toBeNull();
    expect(screen.getByText("Arquivar tática?")).toBeOnTheScreen();
    expect(screen.getByRole("alert")).toHaveTextContent(/entrou num treino/);
    expect(apagar()).toBeNull();
  });

  it("não diz que apagou se o aparelho recusou", async () => {
    await abrirAFolha();
    await tocar("Apagar para sempre");
    jest.mocked(AsyncStorage.multiRemove).mockRejectedValueOnce(new Error("bloqueado"));
    await tocar("Apagar para sempre");
    expect(endereco()).toBe("/tatica/minha");
    expect(screen.getByRole("alert")).toHaveTextContent("O aparelho não apagou. Tente de novo.");
  });

  it("o toque duplo não passa de uma pergunta para a outra", async () => {
    // Sem esperar entre os dois: o segundo cai no botão que nasceu no lugar do primeiro.
    const duplo = async (primeiro: string, segundo: string) => {
      await act(async () => jest.advanceTimersByTime(1000));
      await fireEvent.press(screen.getByRole("button", { name: primeiro }));
      await fireEvent.press((await screen.findAllByRole("button", { name: segundo })).at(-1)!);
      await act(async () => {});
    };
    await abrir("/tatica/minha");
    await tocar(/^Opções/);
    await duplo("Arquivar", "Arquivar");
    expect(await guardado("prancheta:arquivada:minha")).toBeNull();
    await duplo("Apagar para sempre", "Apagar para sempre");
    expect(await guardado("prancheta:tatica:minha")).not.toBeNull();
    expect(screen.getByText("Apagar para sempre?")).toBeOnTheScreen();
    await duplo("Voltar", "Arquivar");
    expect(await guardado("prancheta:arquivada:minha")).toBeNull();
    expect(screen.getByText("Arquivar tática?")).toBeOnTheScreen();
  });
});

it("desenhar na quadra não é interrompido pela outra aba que apaga a tática", async () => {
  await abrir("/tatica/minha/editar");
  expect(await screen.findByRole("button", { name: "Concluir" })).toBeOnTheScreen();
  await AsyncStorage.removeItem("prancheta:tatica:minha");
  await voltarDaOutraAba();
  expect(screen.getByRole("button", { name: "Concluir" })).toBeOnTheScreen();
  expect(screen.queryByText("Esta tática não está aqui")).toBeNull();
});

it("editar em uma aba não é interrompido pelo que muda em outra", async () => {
  await abrir("/tatica/minha/detalhes");
  await fireEvent.changeText(await screen.findByLabelText(/^Nome/), "Outro nome");
  await AsyncStorage.removeItem("prancheta:tatica:minha");
  await voltarDaOutraAba();
  expect(screen.getByLabelText(/^Nome/)).toHaveDisplayValue("Outro nome");
});
