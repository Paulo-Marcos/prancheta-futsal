import { useEffect, useRef, useState } from "react";
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export const DURACAO_DO_PASSO = 1400;
export const PAUSA_ENTRE_PASSOS = 700;

/** Controla em que passo a jogada está e a leva, animada, de um passo ao outro. */
export function useReproducao(total: number, passoInicial = 0) {
  const tempo = useSharedValue(passoInicial);
  const [passo, setPasso] = useState(passoInicial);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const semMovimento = useReducedMotion();

  useEffect(() => () => clearTimeout(espera.current), []);

  /** Mostra o fim do passo na hora. É também o que interrompe a reprodução. */
  function irPara(alvo: number) {
    clearTimeout(espera.current);
    cancelAnimation(tempo);
    tempo.set(alvo);
    setPasso(alvo);
  }

  function animarAte(alvo: number) {
    irPara(alvo - 1);
    setPasso(alvo);
    // A suavização já vem nas amostras do domínio; quem escolhe "sem movimento" nem chega aqui.
    tempo.set(
      withTiming(alvo, {
        duration: DURACAO_DO_PASSO,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.Never,
      }),
    );
  }

  /** Mostra o movimento do passo pedido, não importa em qual a jogada está. */
  function mostrarPasso(alvo: number) {
    if (semMovimento) irPara(alvo);
    else animarAte(alvo);
  }

  function avancar() {
    if (passo < total) mostrarPasso(passo + 1);
  }

  function reproduzirTudo() {
    if (semMovimento) return irPara(total);
    const seguir = (alvo: number) => {
      animarAte(alvo);
      if (alvo < total) {
        espera.current = setTimeout(() => seguir(alvo + 1), DURACAO_DO_PASSO + PAUSA_ENTRE_PASSOS);
      }
    };
    seguir(1);
  }

  return { passo, tempo, irPara, mostrarPasso, avancar, reproduzirTudo };
}
