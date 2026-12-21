import { fireEvent, render, screen } from "@testing-library/react-native";
import { makeMutable } from "react-native-reanimated";
import type { Desenho, Posicao } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import { pontoDoToque } from "./enquadramento";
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
  opcoes: { passo?: number; tempo?: number; voce?: Posicao; aoTocar?: (p: Ponto) => void } = {},
) {
  const { passo = 0, tempo = passo, voce = "E", aoTocar } = opcoes;
  await render(
    <Quadra
      desenho={desenho}
      passo={passo}
      tempo={makeMutable(tempo)}
      voce={voce}
      rotulo="Passo 1 de 1: D passa para E."
      aoTocar={aoTocar}
    />,
  );
  // 22,4 m de quadra em 224 px: 10 px por metro.
  await fireEvent(screen.getByTestId("quadra"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 224, height: 236 } },
  });
}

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
