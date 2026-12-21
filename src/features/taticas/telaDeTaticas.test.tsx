import { render, screen, userEvent } from "@testing-library/react-native";
import { TelaDeTaticas } from "./TelaDeTaticas";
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

beforeEach(() => render(<TelaDeTaticas equipe="Equipe de exemplo" taticas={taticas} />));

it("mostra de que tipo é e o tamanho de cada tática", () => {
  expect(screen.getByText("Movimento · 3-1")).toBeOnTheScreen();
  expect(screen.getAllByText("2 variantes · 2 passos")).toHaveLength(2);
});

it("busca pelo nome, sem ligar para acento", async () => {
  await user.type(screen.getByLabelText("Buscar tática"), "tras");
  expect(screen.getByText("Oito por trás")).toBeOnTheScreen();
  expect(screen.queryByText("Paralela")).not.toBeOnTheScreen();
});

it("filtra por tipo", async () => {
  await user.press(screen.getByRole("radio", { name: "Movimento" }));
  expect(screen.getByText("Paralela")).toBeOnTheScreen();
  expect(screen.queryByText("Oito por trás")).not.toBeOnTheScreen();
});

it("explica a lista vazia e limpa a busca num toque", async () => {
  await user.press(screen.getByRole("radio", { name: "Bola parada" }));
  expect(screen.getByText("Nenhuma tática encontrada")).toBeOnTheScreen();
  await user.press(screen.getByRole("button", { name: "Limpar busca" }));
  expect(screen.getByText("Paralela")).toBeOnTheScreen();
  expect(screen.getByRole("radio", { name: "Todas" })).toBeChecked();
});
