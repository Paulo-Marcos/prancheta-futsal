import { act, fireEvent, render, screen, userEvent, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { Pressable, Text, type PressableProps } from "react-native";
import { ECO_EM_MS } from "@/compartilhado/controles/useEcoDoToque";
import type { Marcas } from "@/dominio/tatica/lista";
import { TATICA } from "./taticaDeTeste";
import { esperarOPainelOuvir } from "./telaDeTeste";
import { TelaDeTaticas } from "./TelaDeTaticas";

const mockAbrir = jest.fn();
jest.mock("expo-router", () => ({
  Link: ({ href, children }: { href: string; children: ReactElement<PressableProps> }) =>
    jest
      .requireActual<typeof import("react")>("react")
      .cloneElement(children, { onPress: () => mockAbrir(href) }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const taticas = [
  TATICA,
  { ...TATICA, id: "oito", nome: "Oito por trás", tipo: "Rotação" },
  { ...TATICA, id: "canto", nome: "Canto", tipo: "Rotação" },
];
const marcar = (...estudadas: string[]): Marcas => ({
  estudadas: new Set(estudadas),
  arquivadas: new Set(),
});
const arquivar = (...arquivadas: string[]): Marcas => ({
  estudadas: new Set(["oito"]),
  arquivadas: new Set(arquivadas),
});

const pessoa = userEvent.setup();
const tocar = (name: string | RegExp) => pessoa.press(screen.getByRole("button", { name }));
const opcoes = () => screen.getAllByRole("radio").map((opcao) => opcao.props.accessibilityLabel);
/** O primeiro título é o da tela. */
const naLista = () =>
  screen
    .getAllByRole("heading")
    .slice(1)
    .map(({ children }) => children[0]);
const CONVITE = (
  <Pressable onPress={() => mockAbrir("/instalar")}>
    <Text>Convite</Text>
  </Pressable>
);
const abrirLista = (marcas: Marcas) =>
  render(<TelaDeTaticas taticas={taticas} marcas={marcas} convite={CONVITE} />);
const passar = () => act(() => new Promise((ir) => setTimeout(ir, ECO_EM_MS + 20)));
async function mostrar(nome: string | RegExp) {
  await tocar(/^Filtrar/);
  await esperarOPainelOuvir();
  await pessoa.press(screen.getByRole("radio", { name: nome }));
  await tocar("Fechar");
  await passar();
}

beforeEach(() => mockAbrir.mockClear());

it("o cartão diz qual já foi estudada, e só ela", async () => {
  await abrirLista(marcar("oito"));
  expect(screen.getAllByText("Já estudei")).toHaveLength(1);
  const cartao = screen.getByText("Oito por trás").parent!;
  expect(within(cartao).getByText("Já estudei")).toBeOnTheScreen();
});

it("o painel é uma escolha só, com quantas são em cada uma", async () => {
  await abrirLista(marcar("oito"));
  await tocar("Filtrar");
  await esperarOPainelOuvir();
  expect(opcoes()).toEqual([
    "Todas, 3 táticas",
    "Falta estudar, 2 táticas",
    "Já estudei, 1 tática",
    "Rotação, 2 táticas",
    "Movimentação, 1 tática",
  ]);
  await pessoa.press(screen.getByRole("radio", { name: /^Falta estudar/ }));
  await pessoa.press(screen.getByRole("radio", { name: /^Rotação/ }));
  expect(screen.getByRole("radio", { name: /^Rotação/ })).toBeChecked();
  expect(screen.getByRole("radio", { name: /^Falta estudar/ })).not.toBeChecked();
});

it("as setas andam da situação para o tipo, sem parar no meio", async () => {
  await abrirLista(marcar());
  await tocar("Filtrar");
  await esperarOPainelOuvir();
  await pessoa.press(screen.getByRole("radio", { name: /^Já estudei/ }));
  const evento = { nativeEvent: { key: "ArrowDown" }, preventDefault: jest.fn() };
  await fireEvent(screen.getByRole("radio", { name: /^Já estudei/ }), "keyDown", evento);
  expect(screen.getByRole("radio", { name: /^Rotação/ })).toBeChecked();
});

it.each([
  [/^Falta estudar/, "Falta estudar", ["Paralela", "Canto"]],
  [/^Já estudei/, "Já estudei", ["Oito por trás"]],
  [/^Rotação/, "Rotação", ["Oito por trás", "Canto"]],
])("%s: a etiqueta diz o que está na lista e volta a todas", async (opcao, nome, quais) => {
  await abrirLista(marcar("oito"));
  expect(screen.queryByRole("button", { name: /^Mostrando/ })).toBeNull();
  await mostrar(opcao);
  expect(naLista()).toEqual(quais);
  expect(screen.getByRole("button", { name: `Filtrar. Mostrando ${nome}` })).toBeOnTheScreen();
  await tocar(`Mostrando ${nome}. Mostrar todas`);
  expect(naLista()).toEqual(["Paralela", "Oito por trás", "Canto"]);
  expect(screen.queryByRole("button", { name: /^Mostrando/ })).toBeNull();
});

it("tirar a etiqueta não perde a palavra, e o toque duplo nela não abre o cartão que sobe", async () => {
  await abrirLista(marcar("oito"));
  await pessoa.type(screen.getByLabelText("Buscar tática"), "o");
  await mostrar(/^Já estudei/);
  await tocar(/^Mostrando/);
  expect(naLista()).toEqual(["Oito por trás", "Canto"]);
  await pessoa.press(screen.getByText("Oito por trás"));
  expect(mockAbrir).not.toHaveBeenCalled();
  await passar();
  await pessoa.press(screen.getByText("Oito por trás"));
  expect(mockAbrir).toHaveBeenCalledWith("/tatica/oito");
});

it("quem já estudou todas ouve isso, e volta a ver todas", async () => {
  await abrirLista(marcar("oito", "canto", "paralela"));
  await mostrar(/^Falta estudar/);
  expect(screen.getByText("Você já estudou todas")).toBeOnTheScreen();
  expect(screen.getByText("Quando entrar uma tática nova, ela aparece aqui.")).toBeOnTheScreen();
  await tocar("Mostrar todas");
  expect(naLista()).toHaveLength(3);
});

it("sem nenhuma marcada, diz como marcar", async () => {
  await abrirLista(marcar());
  await mostrar(/^Já estudei/);
  expect(screen.getByText("Nenhuma marcada ainda")).toBeOnTheScreen();
  expect(screen.getByText("Abra uma tática e ligue “Já estudei” em Opções.")).toBeOnTheScreen();
  await tocar("Mostrar todas");
  expect(naLista()).toHaveLength(3);
});

it("com uma palavra que não aparece ali, oferece procurar em todas", async () => {
  await abrirLista(marcar("oito"));
  await pessoa.type(screen.getByLabelText("Buscar tática"), "canto");
  await mostrar(/^Já estudei/);
  expect(screen.getByText("Nada em Já estudei com “canto”")).toBeOnTheScreen();
  await tocar("Procurar em todas");
  expect(naLista()).toEqual(["Canto"]);
});

describe("com táticas arquivadas", () => {
  it("elas somem da lista, da busca, dos tipos e das contagens, e o painel ganha Arquivadas", async () => {
    await abrirLista(arquivar("oito", "paralela"));
    expect(naLista()).toEqual(["Canto"]);
    await tocar("Filtrar");
    await esperarOPainelOuvir();
    expect(opcoes()).toEqual([
      "Todas, 1 tática",
      "Falta estudar, 1 tática",
      "Já estudei, 0 táticas",
      "Rotação, 1 tática",
      "Arquivadas, 2 táticas",
    ]);
    await pessoa.press(screen.getByRole("radio", { name: /^Arquivadas/ }));
    await tocar("Fechar");
    await passar();
    expect(naLista()).toEqual(["Paralela", "Oito por trás"]);
    await tocar("Mostrando Arquivadas. Mostrar todas");
    await pessoa.type(screen.getByLabelText("Buscar tática"), "oito");
    expect(screen.getByText("Nada com “oito”")).toBeOnTheScreen();
  });

  it("desarquivada a última, volta a mostrar todas", async () => {
    await abrirLista(arquivar("oito"));
    await mostrar(/^Arquivadas/);
    expect(naLista()).toEqual(["Oito por trás"]);
    await screen.rerender(<TelaDeTaticas taticas={taticas} marcas={arquivar()} />);
    expect(naLista()).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /^Mostrando/ })).toBeNull();
  });

  it("com todas arquivadas, leva a elas", async () => {
    await abrirLista(arquivar("oito", "paralela", "canto"));
    expect(screen.getByText("Todas estão arquivadas")).toBeOnTheScreen();
    await tocar("Mostrar arquivadas");
    expect(naLista()).toHaveLength(3);
  });
});

it("nem o convite, que volta para o alto da lista, ouve o toque duplo na etiqueta", async () => {
  await abrirLista(marcar("oito"));
  await mostrar(/^Já estudei/);
  await tocar(/^Mostrando/);
  await pessoa.press(screen.getByText("Convite"));
  expect(mockAbrir).not.toHaveBeenCalled();
  await passar();
  await pessoa.press(screen.getByText("Convite"));
  expect(mockAbrir).toHaveBeenCalledWith("/instalar");
});
