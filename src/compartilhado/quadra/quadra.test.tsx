import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ComponentProps } from "react";
import { StyleSheet } from "react-native";
import { makeMutable } from "react-native-reanimated";
import type { Desenho, Posicao } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import { pontoDoToque, PROPORCAO } from "./enquadramento";
import { PontoCombinado } from "./MarcaDoToque";
import { useMedidaDaQuadra } from "./MolduraDaQuadra";
import { Quadra } from "./Quadra";
import { Bloqueio } from "./Setas";

const desenho: Desenho = {
  versao: 1,
  inicio: { pecas: { X1: [10, 10], D: [16, 14], E: [4, 14], GA: [10, 1] }, bola: "D" },
  passos: [{ texto: "D passa para E.", movimentos: { E: { ate: [4, 8] } }, bola: "E" }],
};

const comBloqueio: Desenho = {
  ...desenho,
  passos: [{ texto: "E bloqueia.", movimentos: { E: { ate: [8, 10] } }, bola: "D", bloqueio: "E" }],
};

async function abrir(
  opcoes: {
    passo?: number;
    tempo?: number;
    voce?: Posicao;
    aoTocar?: (p: Ponto) => void;
    /** Altura que o painel deixa para a quadra. */
    altura?: number;
    largura?: number;
  } = {},
) {
  const { passo = 0, tempo = passo, voce = "E", aoTocar, altura = 1000, largura = 224 } = opcoes;
  await render(
    <Tela
      desenho={desenho}
      passo={passo}
      tempo={makeMutable(tempo)}
      voce={voce}
      rotulo="Passo 1 de 1: D passa para E."
      toque={aoTocar && { aoTocar, inicioDaMira: [4, 14] }}
    />,
  );
  // 22,4 m de quadra em 224 px: 10 px por metro.
  await medirEntorno(altura, largura);
}

/** Quem guarda a medida é a tela. */
function Tela(props: Omit<ComponentProps<typeof Quadra>, "medida">) {
  return <Quadra {...props} medida={useMedidaDaQuadra()} />;
}

async function medirEntorno(height: number, width = 390) {
  await fireEvent(screen.getByTestId("entorno"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  });
}
const estiloDe = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

it("descreve o passo para quem não vê a quadra", async () => {
  await abrir();
  expect(screen.getByRole("img", { name: "Passo 1 de 1: D passa para E." })).toBeOnTheScreen();
});

it("empilha adversários, setas, nossas peças e a bola por cima de tudo", async () => {
  await abrir({ passo: 1 });
  expect(camadas()).toEqual(["chão", "adversário", "adversário", "setas", "D", "E", "bola"]);
});

it("não mostra seta na posição inicial", async () => {
  await abrir({ passo: 0 });
  expect(tracejados()).toBe(0);
});

it("mostra o passe tracejado e de onde a peça saiu", async () => {
  await abrir({ passo: 1 });
  // Contorno e miolo do passe, mais o círculo da posição anterior.
  expect(tracejados()).toBe(3);
});

it("move a peça só por transform, seguindo o tempo da jogada", async () => {
  await abrir({ passo: 1, tempo: 1 });
  // E termina em [4, 8]; o quadro da peça tem 3,2 m e a quadra começa em [-1,2, -2].
  const pecaE = screen.container
    .queryAll((no) => letrasDe(no) === "E" && no.type === "View")
    .at(-1);
  expect(pecaE).toHaveAnimatedStyle({
    transform: [{ translateX: (4 + 1.2 - 1.6) * 10 }, { translateY: (8 + 2 - 1.6) * 10 }],
  });
});

it("afasta a barra do bloqueio quando quem bloqueia é você, para o anel não a tapar", async () => {
  await render(<Bloqueio desenho={comBloqueio} passo={1} voce="D" />);
  const daEquipe = distanciaDaBarra();
  await render(<Bloqueio desenho={comBloqueio} passo={1} voce="E" />);
  expect(distanciaDaBarra()).toBeGreaterThan(daEquipe);
});

it.each([
  [true, ["#FFFFFF"]],
  [false, ["#0A1D42", "#FFC928"]],
])("liga o toque ao combinado: acertou %s, traço %j", async (acertou, cores) => {
  await render(<PontoCombinado toque={[9, 10]} alvo={[4, 10]} acertou={acertou} />);
  const tracos = daEspecie(screen.container, "RNSVGPath").filter(
    (no) => no.props.d === "M9 10L4 10",
  );
  expect(tracos.map((no) => corDoTraco(no))).toEqual(cores);
});

it("converte o toque em metros da quadra", async () => {
  const aoTocar = jest.fn();
  await abrir({ aoTocar });
  const area = screen.getByTestId("area-de-toque");
  const toque = { nativeEvent: { locationX: 62, locationY: 160, pageX: 62, pageY: 160 } };
  await fireEvent(area, "responderGrant", toque);
  await fireEvent(area, "responderRelease", toque);
  const [x, y] = aoTocar.mock.calls[0][0];
  expect(x).toBeCloseTo(5);
  expect(y).toBeCloseTo(14);
});

it("encolhe até a altura que sobra e segue medindo o toque em metros", async () => {
  const aoTocar = jest.fn();
  await abrir({ aoTocar, altura: 118, largura: 390 });
  expect(estiloDe("quadra").width).toBeCloseTo(112);
  const area = screen.getByTestId("area-de-toque");
  const toque = { nativeEvent: { locationX: 31, locationY: 80, pageX: 31, pageY: 80 } };
  await fireEvent(area, "responderGrant", toque);
  await fireEvent(area, "responderRelease", toque);
  const [x, y] = aoTocar.mock.calls[0][0];
  expect(x).toBeCloseTo(5);
  expect(y).toBeCloseTo(14);
});

it("usa a largura inteira, a menos que a altura não deixe", async () => {
  await abrir();
  await medirEntorno(516);
  expect(estiloDe("quadra")).toMatchObject({ width: 390, aspectRatio: PROPORCAO });
  await medirEntorno(312);
  expect(estiloDe("quadra").width).toBeCloseTo(312 * PROPORCAO);
});

it("não aparece em tamanho nenhum antes de medir a tela", async () => {
  await abrir({ altura: 0 });
  expect(estiloDe("quadra").width).toBe(0);
  expect(camadas()).toEqual(["chão"]);
});

it("fica com a altura que sobra do painel, e para em 180 px", async () => {
  await abrir();
  expect(estiloDe("entorno")).toMatchObject({
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 180,
    minHeight: 180,
  });
});

it("dá o mesmo ponto em qualquer tamanho de tela", () => {
  const [x, y] = pontoDoToque({ x: 195, y: 195 }, 390);
  expect(x).toBeCloseTo(10);
  expect(y).toBeCloseTo(9.2);
});

type No = typeof screen.container;

function tracejados(): number {
  return screen.container.queryAll((no) => no.props.strokeDasharray != null).length;
}

function distanciaDaBarra(): number {
  return Number(daEspecie(screen.container, "RNSVGRect").at(-1)?.props.x);
}

/** O react-native-svg entrega a cor como número ARGB. */
function corDoTraco(no: No): string {
  return `#${(no.props.stroke.payload & 0xffffff).toString(16).padStart(6, "0").toUpperCase()}`;
}

/** Do fundo para a frente, o que cada desenho mostra. */
function camadas(): string[] {
  return daEspecie(screen.container, "RNSVGSvgView").map((svg) => {
    if (daEspecie(svg, "RNSVGRect").length > 5) return "chão";
    if (daEspecie(svg, "RNSVGRadialGradient").length === 0) return "setas";
    const formas = daEspecie(svg, "RNSVGPath").length;
    return letrasDe(svg) || (formas === 1 ? "adversário" : "bola");
  });
}

function letrasDe(no: No): string {
  return daEspecie(no, "RNSVGTSpan")
    .map((letra) => letra.props.content)
    .join("");
}

function daEspecie(no: No, especie: string): No[] {
  return no.queryAll((filho) => filho.type === especie);
}
