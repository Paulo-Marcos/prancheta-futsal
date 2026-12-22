import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen, within } from "@testing-library/react-native";
import { useState } from "react";
import { cores } from "@/compartilhado/tema/tema";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";
import {
  abrirOpcoes,
  apertar,
  botao,
  irParaTreinar,
  medirQuadra,
  respirar,
  seguir,
  tocar,
} from "./telaDeTeste";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn() },
  useCanGoBack: () => true,
  usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const gravar = jest.fn<Promise<boolean>, [boolean]>();
/** Como a rota: a marca só muda na tela depois de gravada. */
function Tela() {
  const [marcado, setMarcado] = useState(false);
  const aoMarcar = async (novo: boolean) => {
    const guardou = await gravar(novo);
    if (guardou) setMarcado(novo);
    return guardou;
  };
  return <TelaDaTatica tatica={TATICA} estudo={{ marcado, aoMarcar }} />;
}

beforeEach(async () => {
  jest.useFakeTimers();
  gravar.mockReset().mockResolvedValue(true);
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

async function abrir() {
  await render(<Tela />);
  await medirQuadra();
}
async function treinarAteOFim() {
  await irParaTreinar();
  for (const nome of ["Continuar", "Ver resultado"]) {
    await tocar("Fico parado");
    await respirar();
    await seguir(nome);
  }
}
const chave = () => screen.getByRole("switch", { name: "Já estudei" });

describe("em Opções", () => {
  it("a chave liga e desliga, com o painel aberto", async () => {
    await abrir();
    await abrirOpcoes();
    expect(chave()).not.toBeChecked();
    await apertar(chave());
    expect(chave()).toBeChecked();
    await apertar(chave());
    expect(chave()).not.toBeChecked();
    expect(gravar.mock.calls).toEqual([[true], [false]]);
  });

  it("não diz que marcou se não gravou, e avisa", async () => {
    gravar.mockResolvedValueOnce(false);
    await abrir();
    await abrirOpcoes();
    await apertar(chave());
    expect(chave()).not.toBeChecked();
    expect(screen.getByRole("alert")).toHaveTextContent("O aparelho não guardou. Tente de novo.");
    await apertar(chave());
    expect(chave()).toBeChecked();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("no resultado de Treinar", () => {
  const marcado = () =>
    (botao("Já estudei").props as Record<string, unknown>)["aria-pressed"] as boolean;

  it("terminar não marca; o botão marca, fica verde com ✓, e outro toque desmarca", async () => {
    await abrir();
    await treinarAteOFim();
    expect(gravar).not.toHaveBeenCalled();
    expect(marcado()).toBe(false);
    expect(botao("Já estudei")).toHaveStyle({ backgroundColor: cores.azul });
    await tocar("Já estudei");
    await respirar();
    expect(marcado()).toBe(true);
    expect(botao("Já estudei")).toHaveStyle({ backgroundColor: cores.okFundo });
    expect(botao("Já estudei").queryAll(({ type }) => type === "RNSVGPath")).toHaveLength(1);
    await tocar("Já estudei");
    await respirar();
    expect(marcado()).toBe(false);
    expect(gravar.mock.calls).toEqual([[true], [false]]);
  });

  it("o toque duplo não desfaz a marca, nem marca quem só queria ver o resultado", async () => {
    await abrir();
    await irParaTreinar();
    await tocar("Fico parado");
    await respirar();
    await seguir();
    await tocar("Fico parado");
    await respirar();
    await tocar("Ver resultado");
    await tocar("Já estudei");
    expect(gravar).not.toHaveBeenCalled();
    await respirar();
    await tocar("Já estudei");
    await tocar("Já estudei");
    expect(gravar.mock.calls).toEqual([[true]]);
  });

  it("não diz que marcou se não gravou: o aviso fica no lugar do conselho", async () => {
    gravar.mockResolvedValue(false);
    await abrir();
    await treinarAteOFim();
    expect(screen.getByText(/para rever|a sua parte/)).toBeOnTheScreen();
    await tocar("Já estudei");
    await respirar();
    expect(marcado()).toBe(false);
    expect(screen.getByRole("alert")).toHaveTextContent("O aparelho não guardou. Tente de novo.");
    expect(screen.queryByText(/para rever|a sua parte/)).toBeNull();
  });

  it("a marca é a mesma nos dois lugares, e continua depois de treinar de novo", async () => {
    await abrir();
    await treinarAteOFim();
    await tocar("Já estudei");
    await respirar();
    await seguir("Treinar de novo");
    await abrirOpcoes();
    expect(chave()).toBeChecked();
  });
});

it("a recebida por link, que ainda não é da pessoa, não se marca", async () => {
  const guardar = { aoTocar: jest.fn(), comoCopia: false };
  await render(<TelaDaTatica tatica={TATICA} guardar={guardar} />);
  await medirQuadra();
  await treinarAteOFim();
  expect(screen.queryByText("Já estudei")).toBeNull();
  expect(botao("Treinar de novo")).toHaveStyle({ backgroundColor: cores.azul });
  await abrirOpcoes();
  expect(within(screen.getByTestId("painel-lateral")).queryByText("Já estudei")).toBeNull();
});
