import { render, screen, userEvent } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import { TelaDeTaticas } from "./TelaDeTaticas";
import { esperarOPainelOuvir } from "./telaDeTeste";
import { TATICA } from "./taticaDeTeste";

jest.mock("expo-router", () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const taticas = [
  TATICA,
  { ...TATICA, id: "oito", nome: "Oito por trás", tipo: "Rotação" as const },
];
const user = userEvent.setup();

const tocar = (name: string) => user.press(screen.getByRole("button", { name }));
const opcao = (name: string | RegExp) => screen.getByRole("radio", { name });
async function mostrar(tipo: RegExp) {
  await tocar("Filtrar");
  await esperarOPainelOuvir();
  await user.press(opcao(tipo));
}

beforeEach(() => render(<TelaDeTaticas taticas={taticas} convite={<Text>Convite</Text>} />));

it("mostra o nome, o tipo e o sistema de cada tática", () => {
  expect(screen.getByText("Movimentação · 3-1")).toBeOnTheScreen();
  expect(screen.getByText("Rotação · 3-1")).toBeOnTheScreen();
});

it("busca pelo nome, sem ligar para acento", async () => {
  await user.type(screen.getByLabelText("Buscar tática"), "tras");
  expect(screen.getByText("Oito por trás")).toBeOnTheScreen();
  expect(screen.queryByText("Paralela")).not.toBeOnTheScreen();
});

it("filtra por tipo", async () => {
  await mostrar(/^Movimentação/);
  expect(screen.getByText("Paralela")).toBeOnTheScreen();
  expect(screen.queryByText("Oito por trás")).not.toBeOnTheScreen();
});

it("diz onde procurou e abre para todos os tipos, sem perder a palavra", async () => {
  await user.type(screen.getByLabelText("Buscar tática"), "oito");
  await mostrar(/^Movimentação/);
  expect(screen.getByText("Nada em Movimentação com “oito”")).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Procurar em todas" }));
  expect(screen.getByText("Oito por trás")).toBeOnTheScreen();
  expect(screen.queryByText("Paralela")).not.toBeOnTheScreen();
  expect(opcao(/^Todas/)).toBeChecked();
});

it("oferece a lista toda quando a palavra não existe em tipo nenhum", async () => {
  await user.type(screen.getByLabelText("Buscar tática"), "zzz");
  expect(screen.getByText("Nada com “zzz”")).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Ver todas" }));
  expect(screen.getByText("Paralela")).toBeOnTheScreen();
});

it("explica o tipo sem nenhuma tática", async () => {
  await mostrar(/^Rotação/);
  // A última do tipo mudou de tipo no editor enquanto o filtro estava ligado.
  await screen.rerender(<TelaDeTaticas taticas={[TATICA]} />);
  expect(screen.getByText("Nada em Rotação")).toBeOnTheScreen();
  expect(opcao("Rotação, 0 táticas")).toBeChecked();
});

it("o painel só traz os tipos que têm tática, com quantas são", async () => {
  await tocar("Filtrar");
  await esperarOPainelOuvir();
  const nomes = screen.getAllByRole("radio").map(({ props }) => props.accessibilityLabel);
  expect(nomes).toEqual([
    "Todas, 2 táticas",
    "Falta estudar, 2 táticas",
    "Já estudei, 0 táticas",
    "Rotação, 1 tática",
    "Movimentação, 1 tática",
  ]);
});

it("a contagem segue o que está escrito na busca", async () => {
  await user.type(screen.getByLabelText("Buscar tática"), "oito");
  await tocar("Filtrar");
  await esperarOPainelOuvir();
  expect(opcao("Todas, 1 tática")).toBeOnTheScreen();
  expect(opcao("Movimentação, 0 táticas")).toBeOnTheScreen();
});

it("com filtro ligado, o botão diz qual é e muda de cor", async () => {
  const cor = (name: string) =>
    StyleSheet.flatten(screen.getByRole("button", { name }).props.style).backgroundColor;
  const desligado = cor("Filtrar");
  await mostrar(/^Rotação/);
  expect(cor("Filtrar. Mostrando Rotação")).not.toBe(desligado);
  // Escolher vale na hora, com o painel aberto.
  expect(opcao(/^Rotação/)).toBeChecked();
});

it("mostra o convite no alto da lista, menos para quem está procurando", async () => {
  expect(screen.getByText("Convite")).toBeOnTheScreen();
  await mostrar(/^Movimentação/);
  expect(screen.queryByText("Convite")).not.toBeOnTheScreen();
});
