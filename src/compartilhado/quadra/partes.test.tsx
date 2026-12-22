import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { makeMutable } from "react-native-reanimated";
import { comecarDesenho } from "@/dominio/jogada/formacoes";
import type { Desenho } from "@/dominio/jogada/jogada";
import { parteDe } from "@/dominio/jogada/jogada";
import { escolherCapa } from "@/dominio/tatica/capa";
import { Miniatura } from "./Miniatura";
import { useMedidaDaQuadra } from "./MolduraDaQuadra";
import { Quadra } from "./Quadra";

const ATAQUE = comecarDesenho("3-1");
const DEFESA = comecarDesenho("1-2-1", "defesa");
const INTEIRA = comecarDesenho("3-1", "inteira");

const aoTocar = jest.fn();
beforeEach(() => jest.clearAllMocks());

function Tela({ desenho }: { desenho: Desenho }) {
  return (
    <Quadra
      medida={useMedidaDaQuadra(parteDe(desenho))}
      desenho={desenho}
      passo={0}
      tempo={makeMutable(0)}
      voce={null}
      rotulo="Quadra"
      toque={{ aoTocar, inicioDaMira: [10, 33.6] }}
    />
  );
}

async function abrir(desenho: Desenho, width: number, height: number) {
  await render(<Tela desenho={desenho} />);
  await fireEvent(screen.getByTestId("entorno"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  });
}

async function tocar(x: number, y: number) {
  const toque = { nativeEvent: { locationX: x, locationY: y, pageX: x, pageY: y } };
  await fireEvent(screen.getByTestId("area-de-toque"), "responderGrant", toque);
  await fireEvent(screen.getByTestId("area-de-toque"), "responderRelease", toque);
  return aoTocar.mock.lastCall![0];
}

const larguraDaQuadra = () =>
  Number(StyleSheet.flatten(screen.getByTestId("quadra").props.style).width);
const daEspecie = (especie: string) => screen.container.queryAll((no) => no.type === especie);
const vista = () => {
  const { minX, minY, vbWidth, vbHeight } = daEspecie("RNSVGSvgView")[0]!.props;
  return [minX, minY, vbWidth, vbHeight].map(Number);
};

it("a quadra inteira cabe na altura que sobra, sem cortar nem rolar", async () => {
  await abrir(INTEIRA, 390, 440);
  expect(larguraDaQuadra()).toBeCloseTo(224);
  expect(vista()).toEqual([-1.2, -2, 22.4, 44]);
});

it.each<[string, Desenho, number, [number, number]]>([
  ["ataque", ATAQUE, 236, [5, 14]],
  ["defesa", DEFESA, 236, [5, 34.4]],
  ["inteira", INTEIRA, 440, [5, 14]],
])("%s: o toque vira metros da quadra", async (_, desenho, altura, [x, y]) => {
  await abrir(desenho, 390, altura);
  expect(larguraDaQuadra()).toBeCloseTo(224);
  const ponto = await tocar(62, 160);
  expect(ponto).toEqual([expect.closeTo(x), expect.closeTo(y)]);
});

it("mostra um gol no ataque e na defesa, e os dois na inteira", async () => {
  await abrir(INTEIRA, 390, 440);
  // O desenho é o mesmo dos dois lados: a metade de baixo é a de cima espelhada.
  expect(daEspecie("RNSVGPath").filter((no) => /^M8.5 0.02/.test(no.props.d))).toHaveLength(2);
  await abrir(DEFESA, 390, 236);
  expect(vista()).toEqual([-1.2, 18.4, 22.4, 23.6]);
  await abrir(ATAQUE, 390, 236);
  expect(vista()).toEqual([-1.2, -2, 22.4, 23.6]);
});

it("o nosso goleiro é quadrado, com a letra G", async () => {
  await render(<Miniatura desenho={DEFESA} passo={0} />);
  const letras = daEspecie("RNSVGTSpan").map((no) => no.props.content);
  expect(letras.sort()).toEqual(["D", "E", "F", "G", "P"]);
  expect(daEspecie("RNSVGRect").filter((no) => Number(no.props.width) === 1.72)).toHaveLength(1);
});

it("a miniatura recorta na escala de cada parte", async () => {
  await render(<Miniatura desenho={INTEIRA} {...escolherCapa(INTEIRA)} />);
  expect(vista().slice(2)).toEqual([21, 20.25]);
  await render(<Miniatura desenho={DEFESA} {...escolherCapa(DEFESA)} />);
  expect(vista().slice(2)).toEqual([14, 13.5]);
});

it("a miniatura pode mostrar um trecho na largura toda", async () => {
  await render(<Miniatura desenho={INTEIRA} passo={0} trecho={[17.6, 42]} />);
  expect(vista()).toEqual([-1.2, 17.6, 22.4, expect.closeTo(24.4)]);
});
