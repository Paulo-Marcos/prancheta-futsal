import { act, type screen } from "@testing-library/react-native";

type No = ReturnType<typeof screen.getByTestId>;

/** `fireEvent` só entrega o arrasto a quem pede o toque já ao encostar, e aqui quem pede é o botão. */
const avisar = (no: No, evento: string, dados: object) => act(() => no.props[evento](dados));

/** O registro de toques que o PanResponder lê, com um dedo só. */
function evento(x0: number, x: number, instante: number, antes: number) {
  const toque = {
    touchActive: true,
    startPageX: x0,
    startPageY: 0,
    startTimeStamp: 0,
    previousPageX: antes,
    previousPageY: 0,
    previousTimeStamp: instante - 100,
    currentPageX: x,
    currentPageY: 0,
    currentTimeStamp: instante,
  };
  return {
    nativeEvent: { touches: [toque], pageX: x, pageY: 0 },
    touchHistory: {
      touchBank: [toque],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: instante,
    },
  };
}

/** Encosta e leva o dedo na horizontal, devagar, sem soltar. */
export async function puxar(no: No, distancia: number) {
  await avisar(no, "onStartShouldSetResponderCapture", evento(300, 300, 1, 300));
  const passo = Math.sign(distancia) * 10;
  const pegou = no.props.onMoveShouldSetResponderCapture(evento(300, 300 + passo, 1000, 300));
  if (!pegou) return;
  await avisar(no, "onResponderGrant", evento(300, 300 + passo, 1000, 300 + passo));
  const fim = 300 + passo + distancia;
  await avisar(no, "onResponderMove", evento(300, fim, 5000, 300 + passo));
}

export const largar = (no: No) => avisar(no, "onResponderRelease", evento(300, 300, 5000, 300));
