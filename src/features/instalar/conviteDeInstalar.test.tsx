import { act, render, screen, userEvent } from "@testing-library/react-native";
import {
  cabeConvidarParaInstalar,
  dispensarConviteDeInstalar,
} from "@/infraestrutura/aparelho/conviteDeInstalar";
import { ConviteDeInstalar } from "./ConviteDeInstalar";

jest.mock("@/infraestrutura/aparelho/conviteDeInstalar");
jest.mock("expo-router", () => ({ Link: ({ children }: { children: unknown }) => children }));

async function abrir(cabe: boolean) {
  jest.mocked(cabeConvidarParaInstalar).mockResolvedValue(cabe);
  await render(<ConviteDeInstalar />);
  await act(async () => {});
}

it("some quando a pessoa dispensa, e o aparelho lembra", async () => {
  await abrir(true);
  expect(screen.getByText("Deixe na tela inicial")).toBeOnTheScreen();
  await userEvent.setup().press(screen.getByRole("button", { name: "Dispensar" }));
  expect(screen.queryByText("Deixe na tela inicial")).not.toBeOnTheScreen();
  expect(dispensarConviteDeInstalar).toHaveBeenCalled();
});

it("não aparece quando não cabe convidar", async () => {
  await abrir(false);
  expect(screen.queryByText("Deixe na tela inicial")).not.toBeOnTheScreen();
});
