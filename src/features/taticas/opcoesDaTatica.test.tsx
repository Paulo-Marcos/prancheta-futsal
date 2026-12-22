import { render, screen, userEvent } from "@testing-library/react-native";
import { router } from "expo-router";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TATICA } from "./taticaDeTeste";
import { TelaDaTatica } from "./TelaDaTatica";
import { TelaDeTaticas } from "./TelaDeTaticas";

jest.mock("expo-router", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactElement }) =>
    jest.requireActual<typeof import("react")>("react").cloneElement(children, { href } as object),
  router: { push: jest.fn() },
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const pessoa = userEvent.setup();
const tocar = (name: string | RegExp) => pessoa.press(screen.getByRole("button", { name }));

it("a lista leva a Criar tática pelo mais", async () => {
  await render(<TelaDeTaticas equipe="Equipe" taticas={[TATICA]} />);
  expect(screen.getByLabelText("Criar tática")).toBeOnTheScreen();
  expect(JSON.stringify(screen.toJSON())).toContain('"/criar"');
});

it("o filtro traz os tipos que a pessoa criou", async () => {
  const propria: Tatica = { ...TATICA, id: "ca", nome: "Três contra dois", tipo: "Contra-ataque" };
  await render(
    <TelaDeTaticas
      equipe="Equipe"
      taticas={[TATICA, propria]}
      tipos={["Movimento", "Contra-ataque"]}
    />,
  );
  await pessoa.press(screen.getByRole("radio", { name: "Contra-ataque" }));
  expect(screen.getByText("Três contra dois")).toBeOnTheScreen();
  expect(screen.queryByText("Paralela")).toBeNull();
});

it("tática de exemplo não tem opções", async () => {
  await render(<TelaDaTatica tatica={TATICA} />);
  expect(screen.queryByRole("button", { name: "Opções da tática" })).toBeNull();
});

it.each([
  [/^Editar na quadra/, "/tatica/paralela/editar"],
  [/^Editar detalhes/, "/tatica/paralela/detalhes"],
])("na tática da pessoa, %s abre a tela e fecha as opções", async (nome, destino) => {
  await render(<TelaDaTatica tatica={TATICA} editavel />);
  await tocar("Opções da tática");
  await tocar(nome);
  expect(router.push).toHaveBeenLastCalledWith(destino);
  expect(screen.queryByRole("button", { name: nome })).toBeNull();
});

it("tática só com a posição inicial abre, e diz que não há o que treinar", async () => {
  const [principal] = TATICA.variantes;
  const soInicio: Tatica = {
    ...TATICA,
    variantes: [{ ...principal, quandoUsar: "", desenho: { ...principal.desenho, passos: [] } }],
  };
  await render(<TelaDaTatica tatica={soInicio} />);
  expect(screen.getByText("Esta variante ainda não tem passos.")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Ver de novo" })).toBeNull();
  await pessoa.press(screen.getByRole("tab", { name: "Treinar" }));
  expect(screen.getByText("Ainda não há o que treinar")).toBeOnTheScreen();
});
