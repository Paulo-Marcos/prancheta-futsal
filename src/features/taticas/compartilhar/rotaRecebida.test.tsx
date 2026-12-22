import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { Redirect, router } from "expo-router";
import { escreverLink } from "@/dominio/link/link";
import type { Tatica } from "@/dominio/tatica/tatica";
import { taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";
import RotaRecebida from "../../../../app/recebida";
import { TATICAS_DE_EXEMPLO } from "../../exemplo/taticas";
import { TATICA } from "../taticaDeTeste";

const mockEndereco: { "#"?: string } = {};
jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  Redirect: jest.fn(() => null),
  router: { push: jest.fn(), replace: jest.fn() },
  useCanGoBack: () => true,
  usePreventRemove: jest.fn(),
  useFocusEffect: (efeito: () => void) => jest.requireActual("react").useEffect(efeito, [efeito]),
  useLocalSearchParams: () => mockEndereco,
}));
jest.mock("expo-router/head", () => ({ __esModule: true, default: () => null }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const pessoa = userEvent.setup();
const tocar = async (name: string) => pessoa.press(await screen.findByRole("button", { name }));
const guardadas = async () => (await taticasNoAparelho.ler()).taticas;

const codigoDe = (tatica: Tatica) => escreverLink(tatica).split("#")[1]!;
async function abrirLink(tatica: Tatica) {
  mockEndereco["#"] = codigoDe(tatica);
  await render(<RotaRecebida />);
}
/** A rota nova que a tela pediu por último, e o id que está nela. */
function idAberto(): string {
  const destino = jest.mocked(router.replace).mock.calls.at(-1)![0] as string;
  return destino.replace("/tatica/", "");
}

beforeEach(async () => {
  jest.clearAllMocks();
  delete mockEndereco["#"];
  await AsyncStorage.clear();
});

it("guarda com id novo, abre a guardada e, até lá, não deixa nada no aparelho", async () => {
  await abrirLink(TATICA);
  await screen.findByText("Recebida por link");
  expect(await guardadas()).toEqual([]);
  await tocar("Guardar");
  await waitFor(() => expect(router.replace).toHaveBeenCalled());
  expect(idAberto()).not.toBe(TATICA.id);
  expect(await guardadas()).toEqual([{ ...TATICA, id: idAberto(), origem: TATICA.id }]);
});

it("a idêntica abre a da pessoa, sem repetir", async () => {
  await taticasNoAparelho.guardar({ ...TATICA, id: "minha", origem: TATICA.id });
  await abrirLink(TATICA);
  await waitFor(() => expect(Redirect).toHaveBeenCalled());
  expect(jest.mocked(Redirect).mock.calls[0]![0]).toEqual({ href: "/tatica/minha" });
  expect(await guardadas()).toHaveLength(1);
});

it("a de exemplo, idêntica, abre a que já vem no app", async () => {
  await abrirLink(TATICAS_DE_EXEMPLO[1]!);
  await waitFor(() => expect(Redirect).toHaveBeenCalled());
  const href = `/tatica/${TATICAS_DE_EXEMPLO[1]!.id}`;
  expect(jest.mocked(Redirect).mock.calls[0]![0]).toEqual({ href });
});

it("outro link com o app aberto recomeça a tela, sem herdar o Só ver do anterior", async () => {
  await abrirLink(TATICA);
  await tocar("Só ver");
  expect(screen.queryByText("Recebida por link")).toBeNull();
  mockEndereco["#"] = codigoDe({ ...TATICA, id: "outra", nome: "Outra tática" });
  await screen.rerender(<RotaRecebida />);
  expect(screen.getByText("Outra tática")).toBeOnTheScreen();
  expect(screen.getByText("Recebida por link")).toBeOnTheScreen();
});

describe("quando a pessoa tem outra versão", () => {
  const minha: Tatica = { ...TATICA, texto: "Do meu jeito." };
  beforeEach(async () => {
    await taticasNoAparelho.guardar(minha);
    await abrirLink(TATICA);
  });

  it("a cópia entra ao lado, e a dela continua igual, mesmo com o mesmo id no link", async () => {
    await tocar("Guardar como cópia");
    await waitFor(() => expect(router.replace).toHaveBeenCalled());
    const todas = await guardadas();
    expect(todas).toHaveLength(2);
    expect(todas).toContainEqual(minha);
    expect(todas.find(({ id }) => id === idAberto())!.nome).toBe("Paralela (cópia)");
  });

  it("abrir a dela não guarda nada", async () => {
    await tocar("Abrir a minha");
    expect(idAberto()).toBe(TATICA.id);
    expect(await guardadas()).toEqual([minha]);
  });
});

it("aparelho que recusa a gravação não perde a oferta nem troca de tela", async () => {
  await abrirLink(TATICA);
  jest.spyOn(taticasNoAparelho, "guardar").mockResolvedValueOnce(false);
  await tocar("Guardar");
  expect(await screen.findByRole("alert")).toHaveTextContent(/^O aparelho não guardou/);
  expect(router.replace).not.toHaveBeenCalled();
});

it("com o aparelho sem deixar ler, a tática recebida ainda abre", async () => {
  jest.spyOn(taticasNoAparelho, "ler").mockRejectedValueOnce(new Error("bloqueado"));
  await abrirLink(TATICA);
  expect(await screen.findByText("Recebida por link")).toBeOnTheScreen();
});

it("endereço sem tática nenhuma explica, em vez de tela branca", async () => {
  await render(<RotaRecebida />);
  expect(await screen.findByText("O link veio incompleto")).toBeOnTheScreen();
});
