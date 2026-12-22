import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { router } from "expo-router";
import { AppState } from "react-native";
import { escreverLink } from "@/dominio/link/link";
import { criarTatica } from "@/dominio/tatica/criar";
import { cancelarTreino, type Treino } from "@/dominio/treino/treino";
import { TREINO as BASE } from "@/features/calendario/calendarioDeTeste";

/** As telas de verdade, com o roteador de verdade: é aqui que os endereços se encontram. */

const tatica = (id: string, nome: string) => ({ id, nome });
const TREINO: Treino = {
  ...BASE,
  roteiro: [
    { id: "item-1", tipo: "atividade", minutos: 15, nome: "Aquecimento" },
    {
      id: "item-2",
      tipo: "tatica",
      minutos: 20,
      tatica: tatica("escanteio-com-bloqueio", "Escanteio com bloqueio"),
      variante: tatica("bola-para-tras", "Bola para trás"),
    },
    {
      id: "item-3",
      tipo: "tatica",
      minutos: 20,
      tatica: tatica("minha", "Minha"),
      variante: tatica("variante-1", "Principal"),
    },
  ],
};
const MINHA = criarTatica({ id: "minha", nome: "Minha", tipo: "Rotação", formacao: "3-1" });

/** O que outra aba faria: mexe no aparelho sem esta tela saber. */
const plantar = (treino: Treino) =>
  AsyncStorage.setItem(`prancheta:treino:${treino.id}`, JSON.stringify(treino));
const guardado = async (id = "t1"): Promise<Treino> =>
  JSON.parse((await AsyncStorage.getItem(`prancheta:treino:${id}`))!);

let pagina: Awaited<ReturnType<typeof renderRouter>>;
const endereco = () => pagina.getPathnameWithParams();
async function abrir(initialUrl: string) {
  jest.useFakeTimers({ now: new Date(2026, 11, 21, 15) });
  pagina = await renderRouter("./app", { initialUrl });
}
/** Um toque sem pressa: nunca é o eco do anterior. */
async function tocar(name: string | RegExp, papel: "button" | "link" | "checkbox" = "button") {
  await act(() => jest.advanceTimersByTime(1000));
  await fireEvent.press((await screen.findAllByRole(papel, { name })).at(-1)!);
}
const tocarNaSeta = async (nome: string) => {
  await act(() => jest.advanceTimersByTime(1000));
  await fireEvent.press(screen.getAllByLabelText(nome).at(-1)!);
};
const escutas = jest.mocked(AppState.addEventListener);
const voltarADeixarVisivel = async () => {
  await act(async () => {
    for (const [evento, avisar] of escutas.mock.calls) if (evento === "change") avisar("active");
  });
};

beforeEach(async () => {
  escutas.mockClear();
  await AsyncStorage.clear();
  await plantar(TREINO);
  await AsyncStorage.setItem("prancheta:tatica:minha", JSON.stringify(MINHA));
});
afterEach(() => jest.useRealTimers());

describe("do treino para a tática e de volta", () => {
  it("abre na variante do roteiro, e a seta volta para o treino", async () => {
    await abrir("/treinos/t1");
    await fireEvent.press(await screen.findByText("Tática · Bola para trás"));
    const daTatica = "/tatica/escanteio-com-bloqueio?variante=bola-para-tras&treino=t1";
    expect(endereco()).toBe(daTatica);
    expect((await screen.findAllByText("Bola para trás")).length).toBeGreaterThan(0);
    await tocarNaSeta("Voltar para o treino");
    expect(endereco()).toBe("/treinos/t1");
  });

  it("outra variante no endereço da mesma tática abre nela", async () => {
    await abrir("/tatica/escanteio-com-bloqueio?variante=bola-para-tras&treino=t1");
    await tocar(/^Abrir opções/);
    expect(await screen.findByRole("radio", { name: /^Bola para trás/ })).toBeChecked();
    await act(() => router.setParams({ variante: "segundo-pau" }));
    await tocar(/^Abrir opções/);
    expect(await screen.findByRole("radio", { name: /^Segundo pau/ })).toBeChecked();
  });

  it.each([
    [/^Editar na quadra/, "/editar", "Voltar para a tática"],
    [/^Editar detalhes/, "/detalhes", "Voltar para a tática"],
  ])("%s mantém a variante e o treino no endereço, na ida e na volta", async (acao, tela, seta) => {
    await abrir("/tatica/minha?variante=variante-1&treino=t1");
    await tocar(/^Abrir opções/);
    await tocar(acao);
    expect(endereco()).toBe(`/tatica/minha${tela}?variante=variante-1&treino=t1`);
    await screen.findAllByLabelText(seta);
    await tocarNaSeta(seta);
    expect(endereco()).toBe("/tatica/minha?variante=variante-1&treino=t1");
    expect(screen.getByLabelText("Voltar para o treino")).toBeOnTheScreen();
  });

  it("concluir a edição também", async () => {
    await abrir("/tatica/minha/editar?variante=variante-1&treino=t1");
    await tocar("Concluir");
    expect(endereco()).toBe("/tatica/minha?variante=variante-1&treino=t1");
  });
});

describe("tática que chegou por link", () => {
  const [principal] = MINHA.variantes;
  const RECEBIDA = {
    ...MINHA,
    id: "de-fora",
    nome: "Recebida",
    variantes: [principal, { ...principal, id: "variante-2", nome: "Na ala" }] as const,
  };

  it("abre sem as abas de baixo, e guardada abre pelo treino na variante dele", async () => {
    await abrir(escreverLink(RECEBIDA));
    expect(await screen.findByText("Recebida por link")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Áreas do app")).toBeNull();
    await tocar("Guardar");
    await screen.findByLabelText("Voltar para Táticas");
    const id = endereco().replace("/tatica/", "");
    await plantar({
      ...TREINO,
      roteiro: [
        {
          id: "item-1",
          tipo: "tatica",
          minutos: 20,
          tatica: tatica(id, "Recebida"),
          variante: tatica("variante-2", "Na ala"),
        },
      ],
    });
    await act(() => router.push("/treinos/t1"));
    await tocar("Estudar antes do treino");
    expect(endereco()).toBe(`/tatica/${id}?variante=variante-2&treino=t1`);
    await tocar(/^Abrir opções/);
    expect((await screen.findAllByRole("radio", { name: "Na ala" })).at(-1)).toBeChecked();
  });
});

describe("marcar", () => {
  it.each([
    ["2028-02-29", "Dia: Terça, 29 de fevereiro de 2028. Trocar"],
    ["2027-02-29", "Dia: Segunda, 21 de dezembro. Trocar"],
  ])("com ?dia=%s, abre em %s", async (dia, campo) => {
    await abrir(`/treinos/novo?dia=${dia}`);
    expect(await screen.findByRole("button", { name: campo })).toBeOnTheScreen();
  });

  it("salvo, abre o treino", async () => {
    await abrir("/treinos/novo");
    await fireEvent.changeText(await screen.findByLabelText("Foco do treino"), "Defesa");
    await fireEvent.changeText(screen.getByLabelText("Local"), "Quadra 2");
    await tocar("Montar o roteiro");
    await tocar("Salvar treino");
    expect(await screen.findByText("Roteiro vazio")).toBeOnTheScreen();
    expect(endereco()).toMatch(/^\/treinos\/\w+-\w+$/);
  });
});

it("copiar abre a cópia, que é outro treino", async () => {
  await abrir("/treinos/t1");
  await tocar("Opções do treino");
  await tocar(/^Copiar para outro dia/);
  await tocar(/^Quarta, 30 de dezembro/);
  await tocar("Copiar para 30 de dezembro");
  expect(await screen.findByText("Quarta, 30 de dezembro")).toBeOnTheScreen();
  // O segundo toque de um toque duplo cai onde nasce "Estudar antes do treino".
  await fireEvent.press(screen.getAllByText("Estudar antes do treino").at(-1)!);
  const id = endereco().replace("/treinos/", "");
  expect(id).not.toBe("t1");
  expect(await guardado(id)).toEqual({ ...TREINO, id, dia: "2026-12-30" });
  expect(await guardado()).toEqual(TREINO);
});

describe("quem chegou por um link", () => {
  it("volta do roteiro para os dados pela seta, sem sair do editor", async () => {
    await abrir("/treinos/t1/editar");
    await tocar("Montar o roteiro");
    await tocar("Voltar para os dados");
    expect(screen.getByLabelText("Foco do treino")).toBeOnTheScreen();
    expect(endereco()).toBe("/treinos/t1/editar");
  });

  it("volta das táticas para o roteiro pela seta", async () => {
    await abrir("/treinos/t1/editar?etapa=roteiro");
    await tocar("Colocar tática");
    await tocar("Voltar para o roteiro");
    expect(screen.getByTestId("lista-do-roteiro")).toBeOnTheScreen();
    expect(endereco()).toBe("/treinos/t1/editar?etapa=roteiro");
  });
});

describe("com outra aba aberta", () => {
  const DE_LA: Treino = { ...TREINO, foco: "Mudado lá", local: "Quadra 9" };

  it("cancelar e reativar mexem no que está guardado, não no que a tela leu", async () => {
    await abrir("/treinos/t1");
    await tocar("Opções do treino");
    await plantar(DE_LA);
    await tocar(/^Cancelar treino/);
    // Depois de gravar, relê: a tela passa a mostrar o que veio de lá.
    expect(await screen.findByText("Mudado lá")).toBeOnTheScreen();
    expect(screen.getByText("Cancelado")).toBeOnTheScreen();
    expect(await guardado()).toEqual(cancelarTreino(DE_LA));
    await plantar(cancelarTreino({ ...DE_LA, local: "Quadra 10" }));
    await tocar("Reativar treino");
    expect(await screen.findByText("Quadra 10")).toBeOnTheScreen();
    expect(await guardado()).toEqual({ ...DE_LA, local: "Quadra 10" });
  });

  it("salvar uma edição não desfaz o cancelamento feito lá", async () => {
    await abrir("/treinos/t1/editar");
    await fireEvent.changeText(await screen.findByLabelText("Local"), "Quadra 2");
    await plantar(cancelarTreino(TREINO));
    await tocar("Salvar treino");
    expect(await screen.findByText("Cancelado")).toBeOnTheScreen();
    expect(await guardado()).toEqual({ ...cancelarTreino(TREINO), local: "Quadra 2" });
  });

  it("não salva por cima de um registro que deixou de abrir, nem oferece tentar de novo", async () => {
    await abrir("/treinos/t1/editar");
    await fireEvent.changeText(await screen.findByLabelText("Local"), "Quadra 2");
    await AsyncStorage.setItem("prancheta:treino:t1", "{");
    await tocar("Salvar treino");
    expect(await screen.findByText("Não foi possível salvar")).toBeOnTheScreen();
    expect(screen.getByText(/não abre, e salvar/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
    await tocar("Continuar editando");
    expect(screen.queryByText("Não foi possível salvar")).toBeNull();
    expect(screen.getByLabelText("Local")).toHaveDisplayValue("Quadra 2");
    expect(await AsyncStorage.getItem("prancheta:treino:t1")).toBe("{");
  });

  it("relê quando a página volta a ficar visível", async () => {
    await abrir("/treinos/t1");
    await screen.findByText("Bola parada");
    await plantar(DE_LA);
    await voltarADeixarVisivel();
    expect(await screen.findByText("Mudado lá")).toBeOnTheScreen();
  });

  it("falhar ao reler não tira da tela o que já se leu", async () => {
    await abrir("/treinos/t1");
    await screen.findByText("Bola parada");
    jest.mocked(AsyncStorage.getAllKeys).mockRejectedValueOnce(new Error("bloqueado"));
    await voltarADeixarVisivel();
    expect(screen.queryByText("Seus treinos não abriram")).toBeNull();
    expect(screen.getByText("Bola parada")).toBeOnTheScreen();
  });

  it("mas não troca por baixo o que está sendo editado", async () => {
    await abrir("/treinos/t1/editar");
    await fireEvent.changeText(await screen.findByLabelText("Local"), "Quadra 2");
    // Nem um registro que deixou de abrir tira a pessoa do que ela está fazendo.
    await AsyncStorage.setItem("prancheta:treino:t1", "{");
    await voltarADeixarVisivel();
    expect(screen.getByLabelText("Foco do treino")).toHaveDisplayValue("Bola parada");
    expect(screen.getByLabelText("Local")).toHaveDisplayValue("Quadra 2");
  });
});
