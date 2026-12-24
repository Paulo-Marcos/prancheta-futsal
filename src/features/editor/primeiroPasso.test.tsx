import { fireEvent, render, screen } from "@testing-library/react-native";
import { POSICOES, type Desenho, type Posicao } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import {
  arrastar,
  botao,
  camada,
  passarOEco,
  teclar,
  tocarDeRelance,
  tocarNaPeca,
} from "./editorDeTeste";
import { PrimeiroPasso } from "./PrimeiroPasso";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./rotasDeTeste")>("./rotasDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const INICIO: Desenho = {
  versao: 1,
  inicio: { pecas: { F: [10, 17], D: [16, 14], E: [4, 14], P: [10, 5], X1: [10, 12] }, bola: "F" },
  passos: [],
};
const ATE: Record<Posicao, Ponto> = { F: [13, 15], D: [17, 9], E: [6, 10], P: [5, 6] };
const aoConcluir = jest.fn<void, [Desenho, boolean]>();

async function abrir(voce: Posicao, comFoco = false) {
  await render(
    <PrimeiroPasso
      topo={null}
      inicio={INICIO}
      voce={voce}
      rumo={ATE[voce]}
      recebe="D"
      comFoco={comFoco}
      aoConcluir={aoConcluir}
    />,
  );
  await fireEvent(screen.getByTestId("entorno"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 224, height: 236 } },
  });
}
const conferirFrase = (frase: string) =>
  expect(screen.getByRole("heading", { name: frase })).toBeOnTheScreen();
const apagado = (nome: string) =>
  expect(screen.getByLabelText(nome).props.accessibilityState).toMatchObject({ disabled: true });

const ARRASTE = "Arraste a peça amarela para onde você vai correr.";
const PASSE = "Agora o passe: toque em D e em Dar a bola.";
const PRONTO = "É um passo: uma corrida e um passe ao mesmo tempo.";

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

it.each(POSICOES)("%s monta uma corrida e um passe, e entrega o passo", async (voce) => {
  await abrir(voce);
  conferirFrase(ARRASTE);
  await arrastar(INICIO.inicio.pecas[voce]!, ATE[voce]);
  conferirFrase(PASSE);
  await tocarNaPeca(voce === "D" ? ATE.D : INICIO.inicio.pecas.D!);
  conferirFrase("Isso. Agora toque em Dar a bola.");
  await tocarDeRelance(botao("Dar a bola"));
  conferirFrase(PRONTO);
  // O segundo de um toque duplo não leva para fora.
  await tocarDeRelance(botao("Pronto"));
  expect(aoConcluir).not.toHaveBeenCalled();
  passarOEco();
  await tocarDeRelance(botao("Pronto"));
  expect(aoConcluir).toHaveBeenCalledTimes(1);
  expect(aoConcluir.mock.lastCall![0].passos).toEqual([
    { texto: "", movimentos: { [voce]: { ate: ATE[voce] } }, bola: "D" },
  ]);
});

it("arrastar menos do que uma corrida, ou só tocar, não avança e diz por quê", async () => {
  await abrir("E");
  const pouco = "Foi pouco. Segure a peça amarela e arraste mais longe.";
  await tocarNaPeca([4, 14]);
  conferirFrase(pouco);
  await arrastar([4, 14], [4.2, 14]);
  conferirFrase(pouco);
  await arrastar([4, 14], ATE.E);
  conferirFrase(PASSE);
});

it("só responde o que a tarefa pede, e o apagado diz por quê", async () => {
  await abrir("E");
  await arrastar([10, 17], [13, 15]);
  conferirFrase(ARRASTE);
  apagado("Dar a bola. Primeiro, mova a peça amarela.");
  apagado("Curvar. Primeiro, mova a peça amarela.");
  apagado("Bloquear. Primeiro, mova a peça amarela.");
  apagado("Pronto. Falta mover a peça amarela.");
  await arrastar([4, 14], ATE.E);
  apagado("Curvar. Agora é a vez do passe.");
  apagado("Bloquear. Agora é a vez do passe.");
  apagado("Pronto. Falta o passe.");
  await tocarNaPeca([10, 5]);
  conferirFrase(PASSE);
  await tocarDeRelance(botao("Dar a bola"));
  conferirFrase("Quase. Primeiro toque em D, depois em Dar a bola.");
  await tocarNaPeca([16, 14]);
  await tocarDeRelance(botao("Dar a bola"));
  apagado("Dar a bola. O passo já está pronto.");
});

it("a mão mostra o caminho só até a peça sair do lugar", async () => {
  await abrir("E");
  expect(screen.getByTestId("mao", { includeHiddenElements: true })).toBeTruthy();
  await arrastar([4, 14], ATE.E);
  expect(screen.queryByTestId("mao", { includeHiddenElements: true })).toBeNull();
  expect(camada("E")).toBeTruthy();
});

it("pelo teclado, as setas movem e o Enter confirma", async () => {
  await abrir("E", true);
  conferirFrase("Mova a peça amarela com as setas e confirme com Enter.");
  await teclar(botao(/^Ala esquerda/), "Enter");
  conferirFrase("Ela não saiu do lugar. Use as setas e depois Enter.");
  await teclar(botao(/^Ala esquerda/), "ArrowUp", "ArrowUp", "ArrowRight");
  await teclar(botao(/^Ala esquerda/), "Enter");
  conferirFrase(PASSE);
  await teclar(botao(/^Ala direita/), "Enter");
  conferirFrase("Isso. Agora toque em Dar a bola.");
  await tocarDeRelance(botao("Dar a bola"));
  passarOEco();
  await tocarDeRelance(botao("Pronto"));
  const [{ passos }, peloTeclado] = aoConcluir.mock.lastCall!;
  expect(peloTeclado).toBe(true);
  expect(passos[0]!.movimentos.E!.ate).toEqual([4.5, 13]);
});
