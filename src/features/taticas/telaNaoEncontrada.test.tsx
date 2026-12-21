import { render, screen, userEvent } from "@testing-library/react-native";
import { TelaNaoEncontrada } from "./TelaNaoEncontrada";

const mockIr = jest.fn();
jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { replace: (rota: string) => mockIr(rota) },
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

it("explica o que pode ter acontecido e leva à lista", async () => {
  await render(<TelaNaoEncontrada />);
  expect(screen.getByRole("heading", { name: "Esta tática não está aqui" })).toBeOnTheScreen();
  await userEvent.setup().press(screen.getByRole("button", { name: "Ver as táticas" }));
  expect(mockIr).toHaveBeenCalledWith("/");
});
