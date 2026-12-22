import { render, screen, within } from "@testing-library/react-native";
import { Text } from "react-native";
import { ComAbas } from "./ComAbas";

jest.mock("expo-router", () => ({ Link: ({ children }: { children: unknown }) => children }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

it("mostra só Táticas e Treinos, e diz qual está aberta sem depender da cor", async () => {
  await render(
    <ComAbas aberta="treinos">
      <Text>Conteúdo</Text>
    </ComAbas>,
  );
  expect(screen.getByText("Conteúdo")).toBeOnTheScreen();
  const abas = within(screen.getByLabelText("Áreas do app"));
  expect(abas.getAllByText(/./).map(({ props }) => props.children)).toEqual(["Táticas", "Treinos"]);
  expect(abas.getByLabelText("Treinos")).toBeSelected();
  expect(abas.getByLabelText("Táticas")).not.toBeSelected();
});
