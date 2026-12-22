import { render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";
import { TelaDeTaticas } from "./TelaDeTaticas";
import { esperarOPainelOuvir } from "./telaDeTeste";

jest.mock("expo-router", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactElement }) =>
    jest.requireActual<typeof import("react")>("react").cloneElement(children, { href } as object),
  router: { push: jest.fn() },
  useCanGoBack: () => true,
  usePreventRemove: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const pessoa = userEvent.setup();
const tocar = (name: string | RegExp) => pessoa.press(screen.getByRole("button", { name }));

it("a lista leva a Criar tática pelo mais", async () => {
  await render(<TelaDeTaticas taticas={[TATICA]} />);
  await tocar("Criar tática");
  expect(router.push).not.toHaveBeenCalled();
  await tocar(/^Criar na quadra/);
  expect(router.push).toHaveBeenLastCalledWith("/criar");
  expect(screen.queryByText("Nova tática")).toBeNull();
});

it("o filtro traz os tipos que a pessoa criou", async () => {
  const propria: Tatica = { ...TATICA, id: "ca", nome: "Três contra dois", tipo: "Quadrante" };
  await render(<TelaDeTaticas taticas={[TATICA, propria]} />);
  await tocar("Filtrar por tipo");
  await esperarOPainelOuvir();
  await pessoa.press(screen.getByRole("radio", { name: "Quadrante, 1 tática" }));
  expect(screen.getByText("Três contra dois")).toBeOnTheScreen();
  expect(screen.queryByText("Paralela")).toBeNull();
});

it("da tática de exemplo se edita uma cópia", async () => {
  await render(<TelaDaTatica tatica={TATICA} />);
  await tocar(/^Opções/);
  await esperarOPainelOuvir();
  expect(screen.queryByRole("button", { name: /^Editar (na quadra|detalhes)/ })).toBeNull();
  await tocar(/^Editar uma cópia/);
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: "/criar/quadra",
    params: { copiar: "paralela" },
  });
  expect(screen.queryByLabelText("Opções")).toBeNull();
});

it.each([
  [/^Editar na quadra/, "/tatica/paralela/editar"],
  [/^Editar detalhes/, "/tatica/paralela/detalhes"],
])("na tática da pessoa, %s abre a tela e fecha as opções", async (nome, destino) => {
  await render(<TelaDaTatica tatica={TATICA} editavel />);
  await tocar(/^Opções/);
  await esperarOPainelOuvir();
  expect(screen.queryByRole("button", { name: /^Editar uma cópia/ })).toBeNull();
  await tocar(nome);
  expect(router.push).toHaveBeenLastCalledWith(destino);
  expect(screen.queryByRole("button", { name: nome })).toBeNull();
});

describe("sem passos", () => {
  const [principal] = TATICA.variantes;
  const vazia = { ...principal, desenho: { ...principal.desenho, passos: [] } };

  it("a tática abre na posição inicial e leva à quadra", async () => {
    await render(<TelaDaTatica tatica={{ ...TATICA, variantes: [vazia] }} editavel />);
    expect(screen.getByText("Esta tática ainda não tem passos")).toBeOnTheScreen();
    expect(screen.getByText(principal.nome)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Agora treine" })).toBeNull();
    await tocar("Editar na quadra");
    expect(router.push).toHaveBeenLastCalledWith("/tatica/paralela/editar");
    await pessoa.press(screen.getByRole("button", { name: "Treinar" }));
    expect(screen.getByText("Ainda não há o que treinar")).toBeOnTheScreen();
  });

  it("a variante vazia não prende quem quer voltar para a outra", async () => {
    const outra = { ...vazia, id: "outra", nome: "Fundo" };
    await render(<TelaDaTatica tatica={{ ...TATICA, variantes: [principal, outra] }} editavel />);
    await tocar(/^Opções/);
    await esperarOPainelOuvir();
    await pessoa.press(screen.getByRole("radio", { name: /^Fundo/ }));
    expect(screen.getByText("Esta variante ainda não tem passos")).toBeOnTheScreen();
    await pessoa.press(screen.getByRole("radio", { name: new RegExp(`^${principal.nome}`) }));
    expect(screen.getByRole("button", { name: "Primeiro passo" })).toBeOnTheScreen();
  });
});
