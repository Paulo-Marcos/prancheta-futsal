import { fireEvent, render, screen } from "@testing-library/react-native";
import { POSICOES, type Desenho, type Posicao } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import {
  abrirEditor,
  aoSalvar,
  arrastar,
  botao,
  camada,
  conferirLugar,
  darABola,
  gravado,
  passarOEco,
  TATICA,
  teclar,
  tocar,
  tocarDeRelance,
  tocarNaPeca,
  tocarNaQuadra,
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
const PASSE = "Agora o passe: toque em Dar a bola.";
const RECEBE = "Quem recebe? Toque em D.";
const PRONTO = "É um passo: uma corrida e um passe ao mesmo tempo.";

const anel = () => screen.queryByTestId("anel-de-quem-recebe", { includeHiddenElements: true });
const lugarDeD = (voce: Posicao) => (voce === "D" ? ATE.D : INICIO.inicio.pecas.D!);
/** O que o tutorial ensina. É com estes mesmos toques que se faz no editor. */
async function correrEPassar(voce: Posicao) {
  await arrastar(INICIO.inicio.pecas[voce]!, ATE[voce]);
  await darABola(lugarDeD(voce));
}
async function correrEPassarPeloTeclado(peca: RegExp) {
  await teclar(botao(peca), "ArrowUp", "ArrowUp", "ArrowRight", "Enter");
  await tocarDeRelance(botao("Dar a bola"));
  // De F até D: seis metros para a direita e três para cima, de meio em meio.
  await teclar(mira(), ...Array(11).fill("ArrowRight"), ...Array(5).fill("ArrowUp"), "Enter");
}
const mira = () => screen.getByTestId("area-de-toque");
const entregue = () => aoConcluir.mock.lastCall![0];

beforeEach(() => {
  jest.clearAllMocks();
  aoSalvar.mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

describe("é o editor de verdade", () => {
  /** A mesma posição inicial, com o primeiro passo aberto. */
  async function abrirDeVerdade() {
    const [variante] = TATICA.variantes;
    await abrirEditor({ ...TATICA, variantes: [{ ...variante, desenho: INICIO }] });
    await tocar("Gravar o primeiro passo");
  }

  it.each(POSICOES)("%s faz lá os mesmos toques e tem o mesmo desenho", async (voce) => {
    await abrir(voce);
    await correrEPassar(voce);
    passarOEco();
    await tocarDeRelance(botao("Pronto"));
    await screen.unmount();
    jest.restoreAllMocks();
    aoSalvar.mockResolvedValue(true);

    await abrirDeVerdade();
    await correrEPassar(voce);
    expect(await gravado()).toEqual(entregue());
    expect(entregue().passos).toEqual([
      { texto: "", movimentos: { [voce]: { ate: ATE[voce] } }, bola: "D" },
    ]);
  });

  it("pelo teclado também", async () => {
    await abrir("E", true);
    await correrEPassarPeloTeclado(/^Ala esquerda/);
    passarOEco();
    await tocarDeRelance(botao("Pronto"));
    await screen.unmount();
    jest.restoreAllMocks();
    aoSalvar.mockResolvedValue(true);

    await abrirDeVerdade();
    await correrEPassarPeloTeclado(/^Ala esquerda/);
    expect(await gravado()).toEqual(entregue());
    expect(entregue().passos[0]).toMatchObject({
      movimentos: { E: { ate: [4.5, 13] } },
      bola: "D",
    });
  });
});

it.each(POSICOES)(
  "%s vê a frase de cada hora, e o anel só ao escolher quem recebe",
  async (voce) => {
    await abrir(voce);
    conferirFrase(ARRASTE);
    await arrastar(INICIO.inicio.pecas[voce]!, ATE[voce]);
    conferirFrase(PASSE);
    expect(anel()).toBeNull();
    await tocarDeRelance(botao("Dar a bola"));
    conferirFrase(RECEBE);
    expect(anel()!.props).toMatchObject({ cx: lugarDeD(voce)[0], cy: lugarDeD(voce)[1] });
    // Por fora do anel amarelo, que chega a 1,43 m: ver `desenhoDeTeste`.
    expect(Number(anel()!.props.r)).toBeGreaterThan(1.6);
    // "O círculo branco tracejado" é só ele: o de onde "você" saiu também é tracejado, e amarelo.
    const brancosTracejados = screen.container.queryAll(
      ({ props }) => props.r && props.strokeDasharray && props.stroke?.payload === 0xffffffff,
    );
    expect(brancosTracejados).toHaveLength(1);
    await tocarNaQuadra(lugarDeD(voce));
    conferirFrase(PRONTO);
    expect(anel()).toBeNull();
    // O segundo de um toque duplo não leva para fora.
    await tocarDeRelance(botao("Pronto"));
    expect(aoConcluir).not.toHaveBeenCalled();
    passarOEco();
    await tocarDeRelance(botao("Pronto"));
    expect(aoConcluir).toHaveBeenCalledTimes(1);
  },
);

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
  await tocarDeRelance(botao("Dar a bola"));
  // O segundo de um toque duplo cai aqui, e não responde a pergunta.
  apagado("Dar a bola. Agora, escolha quem recebe.");
  apagado("Curvar. Agora, escolha quem recebe.");
  apagado("Bloquear. Agora, escolha quem recebe.");
  apagado("Pronto. Falta escolher quem recebe.");
  await tocarNaQuadra([16, 14]);
  apagado("Dar a bola. O passo já está pronto.");
});

it.each<Posicao>(["E", "D"])(
  "%s que toca em D antes da hora ouve por onde começar",
  async (voce) => {
    await abrir(voce);
    await arrastar(INICIO.inicio.pecas[voce]!, ATE[voce]);
    const comece = "Quase. Comece por Dar a bola, depois toque em D.";
    await tocarNaPeca(lugarDeD(voce));
    conferirFrase(comece);
    await arrastar(lugarDeD(voce), [18, 5]);
    conferirFrase(comece);
    await darABola(lugarDeD(voce));
    conferirFrase(PRONTO);
  },
);

it("a bola só vai para D: outra peça, a que já a tem ou um ponto vazio dizem onde tocar", async () => {
  await abrir("E");
  await arrastar([4, 14], ATE.E);
  await tocarDeRelance(botao("Dar a bola"));
  for (const errado of [INICIO.inicio.pecas.P!, INICIO.inicio.pecas.F!, ATE.E, [2, 3]] as Ponto[]) {
    await tocarNaQuadra(errado);
    conferirFrase("Quase. Toque em D, com o círculo branco tracejado.");
    conferirLugar("bola", [10.8, 16.3]);
  }
  await tocarNaQuadra([16, 14]);
  conferirFrase(PRONTO);
});

it.each<[Posicao, Ponto]>([
  ["F", INICIO.inicio.pecas.D!],
  ["D", INICIO.inicio.pecas.F!],
  ["E", [15.8, 14.1]],
])(
  "%s solta em cima de quem recebe, ou de quem passa, não esconde D do toque",
  async (voce, em) => {
    await abrir(voce);
    await arrastar(INICIO.inicio.pecas[voce]!, em);
    await tocarDeRelance(botao("Dar a bola"));
    // Aqui a outra está tão perto do dedo quanto D, ou mais.
    await tocarNaQuadra(em);
    conferirFrase(PRONTO);
  },
);

it("a mão mostra o caminho só até a peça sair do lugar", async () => {
  await abrir("E");
  expect(screen.getByTestId("mao", { includeHiddenElements: true })).toBeTruthy();
  await arrastar([4, 14], ATE.E);
  expect(screen.queryByTestId("mao", { includeHiddenElements: true })).toBeNull();
  expect(camada("E")).toBeTruthy();
});

it("pelo teclado, as setas movem, o Enter confirma e a mira escolhe quem recebe", async () => {
  await abrir("E", true);
  conferirFrase("Mova a peça amarela com as setas e confirme com Enter.");
  await teclar(botao(/^Ala esquerda/), "Enter");
  conferirFrase("Ela não saiu do lugar. Use as setas e depois Enter.");
  await teclar(botao(/^Ala esquerda/), "ArrowUp", "ArrowUp", "ArrowRight");
  await teclar(botao(/^Ala esquerda/), "Enter");
  conferirFrase(PASSE);
  await tocarDeRelance(botao("Dar a bola"));
  conferirFrase("Quem recebe? Leve a mira até D e confirme com Enter.");
  await teclar(mira(), "ArrowRight", "Enter");
  conferirFrase("Quase. Leve a mira até D, com o círculo branco tracejado.");
  // Quem anda pelas peças acha D, e só D.
  expect(screen.queryByRole("button", { name: /^Pivô/ })).toBeNull();
  await teclar(botao(/^Ala direita/), "Enter");
  conferirFrase(PRONTO);
  passarOEco();
  await tocarDeRelance(botao("Pronto"));
  expect(aoConcluir.mock.lastCall![1]).toBe(true);
});
