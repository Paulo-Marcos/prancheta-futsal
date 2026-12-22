import { render, screen, userEvent } from "@testing-library/react-native";
import RotaDeCopiar from "../../../app/criar/copiar";

const mockFeitos: unknown[] = [];
const mockAtras = { tem: true };
jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: {
    canDismiss: () => mockAtras.tem,
    dismiss: () => mockFeitos.push("fecha a lista"),
    replace: (destino: unknown) => mockFeitos.push(destino),
  },
  useCanGoBack: () => mockAtras.tem,
  useLocalSearchParams: () => ({ nome: "Minha" }),
}));
jest.mock("expo-router/head", () => ({ __esModule: true, default: () => null }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const QUADRA = { pathname: "/criar/quadra", params: { copiar: "diagonal", nome: "Minha" } };

it.each([
  [
    "não deixa Criar para trás: voltar da tática não passa por ela",
    true,
    ["fecha a lista", QUADRA],
  ],
  ["aberta direto pelo endereço, só dá o lugar à quadra", false, [QUADRA]],
])("copiar %s", async (_, temAtras, feitos) => {
  mockAtras.tem = temAtras;
  mockFeitos.length = 0;
  await render(<RotaDeCopiar />);
  await userEvent.setup().press(screen.getByRole("button", { name: /^Diagonal/ }));
  expect(mockFeitos).toEqual(feitos);
});
