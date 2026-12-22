import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { getAnimatedStyle } from "react-native-reanimated";
import { criarTatica } from "@/dominio/tatica/criar";
import { desenharFormacao, type Formacao } from "@/dominio/jogada/formacoes";
import { ENQUADRAMENTOS } from "@/compartilhado/quadra/enquadramento";
import type { Parte, Ponto } from "@/dominio/quadra/medidas";
import {
  abrirEditor,
  aoSalvar,
  apertar,
  botao,
  camada,
  chave,
  gravado,
  teclar,
  tocar,
  TODA,
} from "./editorDeTeste";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./rotasDeTeste")>("./rotasDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

afterEach(() => jest.restoreAllMocks());
beforeEach(() => {
  jest.clearAllMocks();
  aoSalvar.mockResolvedValue(true);
});

/** A quadra com 10 px por metro, seja qual for a altura dela. */
async function abrir(parte: Parte, formacao: Formacao) {
  const tatica = criarTatica({ id: "a", nome: "A", tipo: "Marcação", parte, formacao });
  await abrirEditor(tatica, true, parte === "inteira" ? TODA : undefined);
  const canto = ENQUADRAMENTOS[parte];
  const noDedo = ([x, y]: Ponto) => {
    const [pageX, pageY] = [(x - canto.x) * 10, (y - canto.y) * 10];
    const nativeEvent = { identifier: "0", locationX: pageX, locationY: pageY, pageX, pageY };
    return { nativeEvent };
  };
  return async (area: string, de: Ponto, ate = de) => {
    const alvo = screen.getByTestId(area);
    await fireEvent(alvo, "responderGrant", noDedo(de));
    if (ate !== de) await fireEvent(alvo, "responderMove", noDedo(ate));
    await fireEvent(alvo, "responderRelease", noDedo(ate));
  };
}
const lerEstilo = getAnimatedStyle as unknown as (no: object) => object;

it("na defesa, arrastar grava em metros da nossa metade e não passa do meio", async () => {
  const gesto = await abrir("defesa", "1-2-1");
  await gesto("area-de-arrasto", [10, 34], [8, 35]);
  await gesto("area-de-arrasto", [10, 27.4], [10, 3]);
  expect((await gravado()).inicio.pecas).toMatchObject({ F: [8, 35], P: [10, 20] });
});

it("na inteira, a peça e o lugar dela crescem uma vez e meia", async () => {
  await abrir("inteira", "3-1");
  expect(StyleSheet.flatten(camada("F").props.style)).toMatchObject({
    width: expect.closeTo(48),
    height: expect.closeTo(48),
  });
  // F em [10, 33,6]: o quadro da peça tem 4,8 m.
  expect(lerEstilo(camada("F"))).toMatchObject({
    transform: [
      { translateX: expect.closeTo((10 + 1.7 - 2.4) * 10) },
      { translateY: expect.closeTo((33.6 + 2.3 - 2.4) * 10) },
    ],
  });
});

it("fora do ataque, o toque no início dá a bola ao adversário", async () => {
  const naInteira = await abrir("inteira", "3-1");
  await naInteira("area-de-arrasto", [10, 29.6]);
  expect((await gravado()).inicio.bola).toBe("X1");
});

it("“Quem recebe?” aceita o adversário, com o anel dele", async () => {
  const gesto = await abrir("defesa", "1-2-1");
  await tocar("Gravar o primeiro passo");
  await gesto("area-de-arrasto", [10, 24]);
  await tocar("Dar a bola");
  const aneis = camada("X3").queryAll((no) => Number(no.props.r) === 1.42);
  expect(aneis.length).toBeGreaterThan(0);
  await gesto("area-de-toque", [2, 27.4]);
  expect((await gravado()).passos[0]!.bola).toBe("X3");
});

it("pelo teclado, a bola solta vai até o nosso gol, e não para no meio", async () => {
  await abrir("defesa", "1-2-1");
  await tocar("Gravar o primeiro passo");
  await teclar(botao(/^Pivô/), "Enter");
  await tocar("Dar a bola");
  await fireEvent(screen.getByTestId("area-de-toque"), "focus");
  const setas = [...Array(8).fill("ArrowRight"), ...Array(40).fill("ArrowDown")];
  await teclar(screen.getByTestId("area-de-toque"), ...setas, "Enter");
  expect((await gravado()).passos[0]!.bola).toEqual([expect.any(Number), 40]);
});

it.each<[Parte, number, number]>([
  ["defesa", 1.2, 18.4],
  ["inteira", 1.7, -2.3],
])("na %s, o alvo do teclado fica em cima da peça", async (parte, borda, topo) => {
  await abrir(parte, "3-1");
  const [x, y] = desenharFormacao("3-1", parte).inicio.pecas.F!;
  // O alvo tem 44 px, e a quadra, 10 px por metro.
  expect(StyleSheet.flatten(botao(/^Fixo/).props.style)).toMatchObject({
    left: expect.closeTo((x + borda) * 10 - 22),
    top: expect.closeTo((y - topo) * 10 - 22),
  });
});

it("chama de adversário quem pode ter a bola, e de marcador só no ataque", async () => {
  const gesto = await abrir("defesa", "1-2-1");
  expect(chave("Adversários")).toBeChecked();
  expect(chave("Nosso goleiro")).toBeChecked();
  expect(botao(/^Adversário 1, com a bola\. Fora da nossa área/)).toBeOnTheScreen();
  await apertar(chave("Adversários"));
  await tocar("Gravar o primeiro passo");
  await gesto("area-de-arrasto", [10, 34]);
  await apertar(chave("Bloquear"));
  expect(screen.getByText(/^Ligue os adversários no Início/)).toBeOnTheScreen();
});

it("na inteira, o toque no goleiro adversário é chute: a nossa equipe não passa para ele", async () => {
  const gesto = await abrir("inteira", "3-1");
  await tocar("Gravar o primeiro passo");
  await gesto("area-de-arrasto", [10, 21]);
  await tocar("Dar a bola");
  await gesto("area-de-toque", [10, 0.5]);
  expect((await gravado()).passos[0]!.bola).toEqual([expect.closeTo(10), expect.closeTo(0.5)]);
});

it("na inteira, o goleiro adversário recebe do companheiro dele", async () => {
  const gesto = await abrir("inteira", "3-1");
  await gesto("area-de-arrasto", [10, 29.6]);
  await tocar("Gravar o primeiro passo");
  await gesto("area-de-arrasto", [10, 21]);
  await tocar("Dar a bola");
  await gesto("area-de-toque", [10, 0.5]);
  expect((await gravado()).passos[0]!.bola).toBe("GA");
});

it("entre duas peças vizinhas, vale a que está mais perto do dedo", async () => {
  // X1 está em [10, 29,6] e F em [10, 33,6].
  const gesto = await abrir("inteira", "3-1");
  await gesto("area-de-arrasto", [10, 31.5]);
  expect((await gravado()).inicio.bola).toBe("X1");
  await gesto("area-de-arrasto", [10, 31.7]);
  expect((await gravado()).inicio.bola).toBe("F");
});
