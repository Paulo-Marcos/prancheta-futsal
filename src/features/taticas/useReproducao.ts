import { useEffect, useRef, useState } from "react";
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";

export const DURACAO_DO_PASSO = 1400;
export const PAUSA_ENTRE_PASSOS = 700;
/** De um passo ao vizinho, fora do movimento: curto, mas dá para seguir a peça com o olho. */
export const DURACAO_DO_DESLIZE = 450;

/** Controla em que passo a jogada está e a leva, animada, de um passo ao outro. */
export function useReproducao(total: number, passoInicial = 0) {
  const tempo = useSharedValue(passoInicial);
  const [passo, setPasso] = useState(passoInicial);
  /** A jogada anda sozinha, de passo em passo, até o fim. */
  const [tocando, setTocando] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const semMovimento = useReducedMotion();

  useEffect(() => () => clearTimeout(espera.current), []);

  /**
   * Para onde as peças estão, e com elas a reprodução: todo movimento novo começa por aqui. Sem
   * cancelar, uma animação nova com o mesmo destino herda o relógio da anterior, se dá por terminada
   * e pula.
   */
  function parar() {
    clearTimeout(espera.current);
    cancelAnimation(tempo);
    setTocando(false);
  }

  /** Mostra o fim do passo na hora. Só serve quando não há de onde sair: abrir ou trocar de desenho. */
  function irPara(alvo: number) {
    parar();
    tempo.set(alvo);
    setPasso(alvo);
  }

  /** Leva as peças ao fim do passo por onde elas passaram, sem pular. */
  function deslizarAte(alvo: number) {
    if (semMovimento) return irPara(alvo);
    parar();
    setPasso(alvo);
    const duracao = duracaoDoDeslize(tempo.get(), alvo);
    if (duracao > 0) tempo.set(andar(alvo, duracao));
  }

  /** Devolve quanto tempo leva, para quem encadeia passos. */
  function animarAte(alvo: number) {
    parar();
    setPasso(alvo);
    const movimento = andar(alvo, DURACAO_DO_PASSO);
    // Quem pede de novo, ou no meio de outro movimento, vê as peças irem ao começo do passo.
    const antes = duracaoDoDeslize(tempo.get(), alvo - 1);
    tempo.set(
      antes === 0 ? movimento : withSequence(ReduceMotion.Never, andar(alvo - 1, antes), movimento),
    );
    return antes + DURACAO_DO_PASSO;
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
      const duracao = animarAte(alvo);
      setTocando(true);
      espera.current =
        alvo < total
          ? setTimeout(() => seguir(alvo + 1), duracao + PAUSA_ENTRE_PASSOS)
          : setTimeout(() => setTocando(false), duracao);
    };
    seguir(1);
  }

  return { passo, tocando, tempo, irPara, deslizarAte, mostrarPasso, avancar, reproduzirTudo };
}

/** A suavização já vem nas amostras do domínio; quem escolhe "sem movimento" nem chega aqui. */
const andar = (alvo: number, duration: number) =>
  withTiming(alvo, { duration, easing: Easing.linear, reduceMotion: ReduceMotion.Never });

/** Voltar quatro passos leva o dobro de voltar um: quatro vezes cansaria, e o mesmo tempo pularia. */
function duracaoDoDeslize(de: number, ate: number): number {
  const passos = Math.abs(ate - de);
  return passos === 0 ? 0 : DURACAO_DO_DESLIZE * Math.max(1, Math.sqrt(passos));
}
