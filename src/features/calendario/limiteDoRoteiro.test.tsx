import { act, render, screen, userEvent } from "@testing-library/react-native";
import { LIMITES_DO_TREINO } from "@/dominio/treino/limites";
import type { Item } from "@/dominio/treino/treino";
import { botao, TATICAS, tocar, TREINO } from "./calendarioDeTeste";
import { EditorDeTreino } from "./EditorDeTreino";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./calendarioDeTeste")>("./calendarioDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const FRASE = "São 100 itens, o limite do treino.";

async function abrirCom(quantos: number) {
  const roteiro = Array.from({ length: quantos }, (_, i): Item => ({
    id: `item-${i}`,
    tipo: "atividade",
    minutos: 5,
    nome: `Etapa ${i}`,
  }));
  await render(
    <EditorDeTreino
      treino={{ ...TREINO, roteiro }}
      novo={false}
      etapaInicial="roteiro"
      hoje="2026-12-21"
      treinos={[]}
      taticas={TATICAS}
      volta={{ para: "/treinos", nome: "Voltar para Treinos" }}
      aoSalvar={async () => true}
      aoConcluir={jest.fn()}
    />,
  );
}

it("com 100 itens diz que é o limite, e não oferece colocar mais", async () => {
  await abrirCom(LIMITES_DO_TREINO.itens);
  expect(screen.getByText(FRASE)).toBeOnTheScreen();
  expect(botao("Colocar atividade")).toBeDisabled();
  expect(botao("Colocar tática")).toBeDisabled();
});

it("faltando um, só uma tática pode ser marcada", async () => {
  await abrirCom(LIMITES_DO_TREINO.itens - 1);
  expect(screen.queryByText(FRASE)).toBeNull();
  await tocar("Colocar tática");
  const caixas = screen.getAllByRole("checkbox");
  await userEvent.setup().press(caixas[0]!);
  await act(async () => {});
  expect(screen.getByText(FRASE)).toBeOnTheScreen();
  await userEvent.setup().press(screen.getAllByRole("checkbox")[1]!);
  const marcadas = screen
    .getAllByRole("checkbox")
    .filter(({ props }) => props["aria-checked"] ?? props.accessibilityState?.checked);
  expect(marcadas).toHaveLength(1);
});
