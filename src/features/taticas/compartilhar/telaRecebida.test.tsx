import { render, screen, userEvent, waitFor } from "@testing-library/react-native";
import { router, usePreventRemove } from "expo-router";
import type { Problema } from "@/dominio/link/link";
import { TATICA } from "../taticaDeTeste";
import { LinkQuebrado } from "./CascaDaRecebida";
import { TelaRecebida } from "./TelaRecebida";
import { esperarOPainelOuvir } from "../telaDeTeste";

jest.mock("expo-router", () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { push: jest.fn(), replace: jest.fn() },
  useCanGoBack: () => true,
  usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const pessoa = userEvent.setup();
const botao = (name: string | RegExp) => screen.queryByRole("button", { name });
const tocar = (name: string | RegExp) => pessoa.press(screen.getByRole("button", { name }));
const aoGuardar = jest.fn<Promise<boolean>, []>();
const aoAbrirAMinha = jest.fn();

beforeEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
  aoGuardar.mockResolvedValue(true);
});

describe("tática nova", () => {
  beforeEach(() => render(<TelaRecebida tatica={TATICA} aoGuardar={aoGuardar} />));

  it("diz de onde veio e só guarda quando a pessoa pede", async () => {
    expect(screen.getByText("Paralela")).toBeOnTheScreen();
    expect(screen.getByText("Recebida por link")).toBeOnTheScreen();
    expect(screen.getByText("Use quando o gol está aberto.")).toBeOnTheScreen();
    expect(aoGuardar).not.toHaveBeenCalled();
    await tocar("Guardar");
    expect(aoGuardar).toHaveBeenCalledTimes(1);
  });

  it("um segundo toque enquanto guarda não guarda outra", async () => {
    let terminar = (_guardou: boolean) => {};
    aoGuardar.mockReturnValue(new Promise((resolver) => (terminar = resolver)));
    await tocar("Guardar");
    await tocar("Guardar");
    terminar(true);
    expect(aoGuardar).toHaveBeenCalledTimes(1);
  });

  it("aparelho cheio: diz que não guardou e deixa tentar de novo", async () => {
    aoGuardar.mockResolvedValueOnce(false);
    await tocar("Guardar");
    expect(await screen.findByRole("alert")).toHaveTextContent(/^O aparelho não guardou/);
    await tocar("Guardar");
    expect(aoGuardar).toHaveBeenCalledTimes(2);
  });

  it("só manda liberar espaço quando é isso que falta", async () => {
    aoGuardar.mockRejectedValueOnce(Object.assign(new Error(), { name: "QuotaExceededError" }));
    await tocar("Guardar");
    expect(await screen.findByRole("alert")).toHaveTextContent(/Libere espaço/);
    aoGuardar.mockResolvedValueOnce(false);
    await tocar("Guardar");
    expect(await screen.findByText("O aparelho não guardou. Tente de novo.")).toBeOnTheScreen();
  });

  it("só ver traz Aprender, Treinar e a variante escolhida, sem guardar nem editar", async () => {
    await tocar(/^Opções/);
    await esperarOPainelOuvir();
    await pessoa.press(screen.getByRole("radio", { name: /^Passa/ }));
    await tocar("Fechar");
    expect(await screen.findByText("Use quando o goleiro sai.")).toBeOnTheScreen();
    await tocar("Só ver");
    expect(botao("Primeiro passo")).toBeOnTheScreen();
    expect(screen.getByText("Use quando o goleiro sai.")).toBeOnTheScreen();
    expect(aoGuardar).not.toHaveBeenCalled();
    await tocar(/^Opções/);
    await esperarOPainelOuvir();
    expect(botao(/^(Editar|Compartilhar)/)).toBeNull();
    await tocar(/^Guardar/);
    expect(aoGuardar).toHaveBeenCalledTimes(1);
  });

  it("voltar com as opções abertas fecha as opções, e não a tática", async () => {
    const segura = () => jest.mocked(usePreventRemove).mock.lastCall![0];
    expect(segura()).toBe(false);
    await tocar(/^Opções/);
    await esperarOPainelOuvir();
    expect(segura()).toBe(true);
    await tocar("Fechar");
    await waitFor(() => expect(segura()).toBe(false));
  });

  it("guardar depois de ver, com o aparelho cheio, volta para onde se tenta de novo", async () => {
    aoGuardar.mockResolvedValue(false);
    await tocar("Só ver");
    await tocar(/^Opções/);
    await esperarOPainelOuvir();
    await tocar(/^Guardar/);
    expect(await screen.findByRole("alert")).toHaveTextContent(/^O aparelho não guardou/);
    expect(botao("Guardar")).toBeOnTheScreen();
  });

  it("o segundo toque em Só ver não anda para o primeiro passo", async () => {
    await tocar("Só ver");
    await tocar("Primeiro passo");
    expect(botao("Primeiro passo")).toBeOnTheScreen();
    const agora = Date.now();
    jest.spyOn(Date, "now").mockReturnValue(agora + 500);
    await tocar("Primeiro passo");
    expect(botao("Primeiro passo")).toBeNull();
  });

  it("dá para treinar sem guardar", async () => {
    await tocar("Só ver");
    await tocar("Treinar");
    expect(botao("Agora treine")).toBeNull();
    expect(aoGuardar).not.toHaveBeenCalled();
  });
});

it("de quem já tem outra versão, oferece a cópia ou a dela, e diz que a dela não muda", async () => {
  await render(
    <TelaRecebida tatica={TATICA} aoGuardar={aoGuardar} aoAbrirAMinha={aoAbrirAMinha} />,
  );
  expect(screen.getByText("Você já tem esta tática")).toBeOnTheScreen();
  expect(screen.getByText(/A sua não muda sem você pedir\.$/)).toBeOnTheScreen();
  await tocar("Abrir a minha");
  expect(aoAbrirAMinha).toHaveBeenCalledTimes(1);
  expect(aoGuardar).not.toHaveBeenCalled();
  await tocar("Guardar como cópia");
  expect(aoGuardar).toHaveBeenCalledTimes(1);
});

it("de quem já tem outra versão, deixa ver a recebida antes de decidir", async () => {
  await render(
    <TelaRecebida tatica={TATICA} aoGuardar={aoGuardar} aoAbrirAMinha={aoAbrirAMinha} />,
  );
  await tocar("Ver a recebida");
  expect(botao("Primeiro passo")).toBeOnTheScreen();
  expect(botao("Treinar")).toBeOnTheScreen();
  expect(aoGuardar).not.toHaveBeenCalled();
  await tocar(/^Opções/);
  await esperarOPainelOuvir();
  await tocar(/^Guardar como cópia/);
  expect(aoGuardar).toHaveBeenCalledTimes(1);
});

it.each<[Problema, string, RegExp]>([
  ["incompleto", "O link veio incompleto", /Peça para enviarem de novo/],
  ["alterado", "O link chegou diferente", /Peça para enviarem de novo/],
  ["futuro", "Seu app é mais antigo que o link", /Atualize o seu/],
])("link %s explica o que houve e leva à lista", async (problema, titulo, saida) => {
  await render(<LinkQuebrado problema={problema} />);
  expect(screen.getByText(titulo)).toBeOnTheScreen();
  expect(screen.getByText(saida)).toBeOnTheScreen();
  await tocar("Ver as táticas");
  expect(router.replace).toHaveBeenCalledWith("/");
});
