import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { makeMutable } from "react-native-reanimated";
import { comecarDesenho } from "@/dominio/jogada/formacoes";
import type { Desenho } from "@/dominio/jogada/jogada";
import { parteDe } from "@/dominio/jogada/jogada";
import { escolherCapa } from "@/dominio/tatica/capa";
import { ENQUADRAMENTOS } from "./enquadramento";
import { Folha } from "./Folha";
import { PontoCombinado, ToqueDoAtleta } from "./MarcaDoToque";
import { Miniatura } from "./Miniatura";
import { Mira } from "./Mira";
import { useMedidaDaQuadra } from "./MolduraDaQuadra";
import { Quadra } from "./Quadra";
import { ParteDaMoldura } from "./recorte";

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
  await abrir(INTEIRA, 390, 446);
  expect(larguraDaQuadra()).toBeCloseTo(234);
  expect(vista()).toEqual([-1.7, -2.3, 23.4, 44.6]);
});

it.each<[string, Desenho, number, number, [number, number]]>([
  ["ataque", ATAQUE, 236, 224, [5, 14]],
  ["defesa", DEFESA, 236, 224, [5, 34.4]],
  ["inteira", INTEIRA, 446, 234, [4.5, 13.7]],
])("%s: o toque vira metros da quadra", async (_, desenho, altura, largura, [x, y]) => {
  await abrir(desenho, 390, altura);
  expect(larguraDaQuadra()).toBeCloseTo(largura);
  const ponto = await tocar(62, 160);
  expect(ponto).toEqual([expect.closeTo(x), expect.closeTo(y)]);
});

it.each([
  ["defesa", DEFESA],
  ["inteira", INTEIRA],
])("na %s, a mira do teclado vai até o nosso gol", async (_, desenho) => {
  await abrir(desenho, 390, 446);
  const mira = screen.getByTestId("area-de-toque");
  await fireEvent(mira, "focus");
  const apertar = (key: string) =>
    fireEvent(mira, "keyDown", { nativeEvent: { key }, preventDefault: jest.fn() });
  for (let i = 0; i < 40; i++) await apertar("ArrowDown");
  await apertar("Enter");
  expect(aoTocar).toHaveBeenLastCalledWith([10, 40]);
});

it("a borda da inteira mostra a peça toda, até no canto", () => {
  const { x, y, largura, altura } = ENQUADRAMENTOS.inteira;
  // Raio de 1 m, uma vez e meia.
  const raio = 1.5;
  expect(x).toBeLessThan(-raio);
  expect(y).toBeLessThan(-raio);
  expect(x + largura).toBeGreaterThan(20 + raio);
  expect(y + altura).toBeGreaterThan(40 + raio);
});

it("o anel da peça na lateral só passa do recorte onde há fundo dos lados", async () => {
  const recorta = () => StyleSheet.flatten(screen.getByTestId("quadra").props.style).overflow;
  await abrir(INTEIRA, 390, 446);
  expect(recorta()).toBeUndefined();
  await abrir(ATAQUE, 390, 236);
  expect(recorta()).toBe("hidden");
});

/** Quanto cresce o que está centrado neste ponto. */
const escalaEm = (x: number, y: number) =>
  daEspecie("RNSVGGroup")
    .map(({ props }) => props.matrix as number[] | undefined)
    .filter((matriz) => matriz?.[4] === x && matriz[5] === y)
    .map((matriz) => matriz![0]);

it.each([
  ["defesa", 1],
  ["inteira", 1.5],
] as const)("na %s, a mira e a marca do toque têm o tamanho das peças", async (parte, escala) => {
  await render(
    <ParteDaMoldura value={parte}>
      <Folha>
        <Mira ponto={[1, 2]} />
        <PontoCombinado toque={[5, 6]} alvo={[3, 4]} acertou={false} />
        <ToqueDoAtleta toque={[5, 6]} alvo={[3, 4]} acertou={false} />
      </Folha>
    </ParteDaMoldura>,
  );
  expect([escalaEm(1, 2), escalaEm(3, 4), escalaEm(5, 6)]).toEqual([[escala], [escala], [escala]]);
});

it("mostra um gol no ataque e na defesa, e os dois na inteira", async () => {
  await abrir(INTEIRA, 390, 446);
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
