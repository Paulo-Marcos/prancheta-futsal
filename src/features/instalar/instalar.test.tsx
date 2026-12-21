import { render, screen, userEvent } from "@testing-library/react-native";
import { TelaDeInstalar } from "./TelaDeInstalar";

const mockIr = jest.fn();
jest.mock("expo-router", () => ({ router: { replace: (rota: string) => mockIr(rota) } }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const user = userEvent.setup();
beforeEach(() => render(<TelaDeInstalar />));

it("ensina no iPhone e troca para o Android", async () => {
  expect(screen.getByText("Três toques no Safari")).toBeOnTheScreen();
  await user.press(screen.getByRole("radio", { name: "Android" }));
  expect(screen.getByText("Três toques no Chrome")).toBeOnTheScreen();
  expect(screen.queryByText("Toque em Compartilhar")).not.toBeOnTheScreen();
});

it("chama de tática, como o resto do app", () => {
  expect(screen.getByText("As táticas da sua equipe na tela inicial do celular")).toBeOnTheScreen();
});

it("deixa seguir no navegador", async () => {
  await user.press(screen.getByRole("button", { name: "Usar no navegador mesmo" }));
  expect(mockIr).toHaveBeenCalledWith("/");
});
