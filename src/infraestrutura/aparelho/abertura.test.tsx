import { render } from "@testing-library/react-native";
import Raiz from "../../../app/_layout";
import { adiantarFontes } from "./fontes";

jest.mock("./fontes", () => ({ adiantarFontes: jest.fn() }));
jest.mock("expo-font", () => ({ useFonts: () => [false, null] }));
jest.mock("expo-router", () => ({ Stack: () => null }));
jest.mock("expo-splash-screen", () => ({ preventAutoHideAsync: jest.fn(), hideAsync: jest.fn() }));

it("a abertura do app já pede todas as fontes, uma vez só", async () => {
  const { rerender } = await render(<Raiz />);
  await rerender(<Raiz />);
  expect(adiantarFontes).toHaveBeenCalledTimes(1);
});
