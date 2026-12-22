import { act, type screen } from "@testing-library/react-native";

type No = ReturnType<typeof screen.getByTestId>;

/** `fireEvent` só entrega o arrasto a quem pede o toque já ao encostar, e aqui quem pede é o botão. */
const avisar = (no: No, evento: string, dados: object) => act(() => no.props[evento](dados));

type Lugar = readonly [x: number, y: number];
const SAIDA: Lugar = [300, 300];

/** O registro de toques que o PanResponder lê, com um dedo só. */
function evento([x, y]: Lugar, instante: number, [antesX, antesY]: Lugar) {
  const toque = {
    touchActive: true,
    startPageX: SAIDA[0],
    startPageY: SAIDA[1],
    startTimeStamp: 0,
    previousPageX: antesX,
    previousPageY: antesY,
    previousTimeStamp: instante - 100,
    currentPageX: x,
    currentPageY: y,
    currentTimeStamp: instante,
  };
  return {
    nativeEvent: { touches: [toque], pageX: x, pageY: y },
    touchHistory: {
      touchBank: [toque],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: instante,
    },
  };
}

const noX = (dx: number, dy = 0): Lugar => [SAIDA[0] + dx, SAIDA[1] + dy];
/** O primeiro passo, que decide de quem é o gesto, não conta na distância. */
const passoDe = (distancia: number) => Math.sign(distancia) * 10;

/** Encosta e dá o primeiro passo. Diz se quem é todo arrastável pegou o gesto. */
export async function comecarArrasto(no: No, distancia: number, dy = 0): Promise<boolean> {
  const passo = noX(passoDe(distancia), dy);
  await avisar(no, "onStartShouldSetResponderCapture", evento(SAIDA, 1, SAIDA));
  return no.props.onMoveShouldSetResponderCapture(evento(passo, 1000, SAIDA));
}

/** Encosta e leva o dedo na horizontal, devagar se não disser em quanto tempo, sem soltar. */
export async function puxar(no: No, distancia: number, duracao = 4000) {
  if (!(await comecarArrasto(no, distancia))) return;
  const passo = noX(passoDe(distancia));
  await avisar(no, "onResponderGrant", evento(passo, 1000, passo));
  const fim = noX(passoDe(distancia) + distancia);
  await avisar(no, "onResponderMove", evento(fim, 1000 + duracao, passo));
}

/** O mesmo onde há botões e texto que rola: quem encosta fora deles já é o dono do toque. */
export async function puxarFora(no: No, ...pontos: Lugar[]) {
  await avisar(no, "onStartShouldSetResponderCapture", evento(SAIDA, 1, SAIDA));
  await avisar(no, "onResponderGrant", evento(SAIDA, 1, SAIDA));
  let antes = SAIDA;
  for (const [i, [dx, dy]] of pontos.entries()) {
    const ponto = noX(dx, dy);
    await avisar(no, "onResponderMove", evento(ponto, 1000 * (i + 1), antes));
    antes = ponto;
  }
}

/** A tela, ou a rolagem dela, pede o toque para si. Diz se quem arrasta o cede. */
export const cede = (no: No): boolean =>
  no.props.onResponderTerminationRequest(evento(SAIDA, 5000, SAIDA));

export const largar = (no: No) => avisar(no, "onResponderRelease", evento(SAIDA, 5000, SAIDA));
