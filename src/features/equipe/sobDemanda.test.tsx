import { fireEvent, render, screen } from "@testing-library/react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { ligarPacote } from "@/compartilhado/lugar/pacote";
import { buscarTelas } from "./buscarTelas";
import { SobDemanda } from "./SobDemanda";

/** Equipe, Convite e Levar só abrem com os dois pacotes. Faltando um, a tela é esta. */
jest.mock("./buscarTelas", () => ({ buscarTelas: jest.fn(async () => ({})) }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const buscarPacote = jest.fn(async () => ({}) as never);
// Como abrir o app: nada chegou ainda.
beforeEach(() => ligarPacote(buscarPacote));

it.each([
  ["o que fala com o banco", buscarTelas],
  ["o das táticas da equipe", buscarPacote],
])(
  "sem %s, diz o que fazer sem afirmar o que não sabe, e tentar de novo abre",
  async (_, falta) => {
    jest.mocked(falta as jest.Mock).mockRejectedValueOnce(new Error("o arquivo não veio"));
    await render(<SobDemanda>{() => <Texto>Abriu</Texto>}</SobDemanda>);
    expect(await screen.findByText("Não abriu")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "Faltou baixar uma parte do app. Confira o sinal e tente de novo. Se continuar assim, feche o app e abra outra vez.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByText("Abriu")).toBeOnTheScreen();
  },
);
