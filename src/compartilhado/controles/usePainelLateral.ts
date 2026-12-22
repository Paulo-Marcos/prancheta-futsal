import { useState } from "react";
import { PanResponder, type PanResponderGestureState } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export const LARGURA_DO_PAINEL = 316;

/** Menos do que isto entre encostar e soltar é toque, não arrasto. */
const FOLGA_DO_DEDO = 8;
/** Quanto puxar, em pixels, ou com que pressa, em pixels por milissegundo, para valer. */
const PUXADA = 72;
const IMPULSO = 0.35;
const DURACAO = 220;

/**
 * Um painel que entra pela direita, por toque ou puxado. Durante o arrasto só o transform muda, e
 * ele acompanha o dedo. Quem pede menos movimento no aparelho o vê abrir e fechar na hora.
 */
export function usePainelLateral() {
  const [aberto, setAberto] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  /** Quanto falta para o painel estar todo na tela, em pixels. */
  const falta = useSharedValue(LARGURA_DO_PAINEL);

  function abrir() {
    setAberto(true);
    falta.set(withTiming(0, { duration: DURACAO, easing: Easing.out(Easing.cubic) }));
  }

  function fechar() {
    falta.set(
      withTiming(
        LARGURA_DO_PAINEL,
        { duration: DURACAO, easing: Easing.in(Easing.cubic) },
        (fim) => {
          "worklet";
          // Interrompido, o painel voltou a abrir.
          if (fim) scheduleOnRN(setAberto, false);
        },
      ),
    );
  }

  /** Some sem animar: a pessoa já está indo para outra tela. */
  function sumir() {
    setAberto(false);
    falta.set(LARGURA_DO_PAINEL);
  }

  /** O arrasto que leva o painel num sentido: -1 abre, 1 fecha. */
  function criarArrasto(sentido: -1 | 1) {
    const saida = sentido < 0 ? LARGURA_DO_PAINEL : 0;
    const comeca = ({ dx, dy }: PanResponderGestureState) =>
      dx * sentido > FOLGA_DO_DEDO && Math.abs(dx) > Math.abs(dy);
    const soltar = ({ dx, vx }: PanResponderGestureState) => {
      setArrastando(false);
      const foi = dx * sentido > PUXADA || vx * sentido > IMPULSO;
      if (foi === sentido < 0) abrir();
      else fechar();
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesto) => comeca(gesto),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        setAberto(true);
        setArrastando(true);
      },
      onPanResponderMove: (_, { dx }) =>
        falta.set(Math.min(Math.max(saida + dx, 0), LARGURA_DO_PAINEL)),
      onPanResponderRelease: (_, gesto) => soltar(gesto),
      onPanResponderTerminate: (_, gesto) => soltar(gesto),
    }).panHandlers;
  }

  const [arrastos] = useState(() => ({ puxador: criarArrasto(-1), painel: criarArrasto(1) }));
  return { aberto, arrastando, falta, abrir, fechar, sumir, arrastos };
}
