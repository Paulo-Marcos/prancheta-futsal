import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen } from "@testing-library/react-native";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { canGoBack: () => true },
  usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(() => AsyncStorage.clear());

it("abre na variante do roteiro, e volta para o treino", async () => {
  const volta = { para: "/treinos/t1", nome: "Voltar para o treino" } as const;
  await render(<TelaDaTatica tatica={TATICA} varianteInicial="passa" volta={volta} />);
  expect(screen.getByText("Use quando o goleiro sai.")).toBeOnTheScreen();
  expect(screen.getByLabelText("Voltar para o treino")).toBeOnTheScreen();
});

it("variante que não existe mais abre a primeira", async () => {
  await render(<TelaDaTatica tatica={TATICA} varianteInicial="sumiu" />);
  expect(screen.getByText("Use quando o gol está aberto.")).toBeOnTheScreen();
});
