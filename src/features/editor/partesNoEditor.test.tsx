import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { getAnimatedStyle } from "react-native-reanimated";
import { criarTatica } from "@/dominio/tatica/criar";
import type { Formacao } from "@/dominio/jogada/formacoes";
import type { Parte, Ponto } from "@/dominio/quadra/medidas";
import {
  abrirEditor,
  aoSalvar,
  apertar,
  botao,
  camada,
  chave,
  gravado,
  tocar,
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

const TOPO: Record<Parte, number> = { ataque: -2, defesa: 18.4, inteira: -2 };

/** A quadra com 10 px por metro, seja qual for a altura dela. */
async function abrir(parte: Parte, formacao: Formacao) {
  const tatica = criarTatica({ id: "a", nome: "A", tipo: "Marcação", parte, formacao });
  await abrirEditor(tatica, true, 440);
  const noDedo = ([x, y]: Ponto) => {
    const [pageX, pageY] = [(x + 1.2) * 10, (y - TOPO[parte]) * 10];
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
      { translateX: expect.closeTo((10 + 1.2 - 2.4) * 10) },
      { translateY: expect.closeTo((33.6 + 2 - 2.4) * 10) },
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
