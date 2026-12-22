import { useEffect, useState } from "react";
import { PanResponder, type PanResponderGestureState } from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { ECO_EM_MS } from "./useEcoDoToque";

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
  /** Abriu agora, por toque: o segundo toque de um toque duplo ainda pode vir. */
  const [recemAberto, setRecemAberto] = useState(false);
  /** Quanto falta para o painel estar todo na tela, em pixels. */
  const falta = useSharedValue(LARGURA_DO_PAINEL);

  function abrir() {
    setAberto(true);
    falta.set(withTiming(0, { duration: DURACAO, easing: Easing.out(Easing.cubic) }));
  }

  function abrirPorToque() {
    abrir();
    setRecemAberto(true);
  }

  useEffect(() => {
    if (!recemAberto) return;
    const prazo = setTimeout(() => setRecemAberto(false), ECO_EM_MS);
    return () => clearTimeout(prazo);
  }, [recemAberto]);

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
    const soltar = ({ dx, vx }: PanResponderGestureState) => {
      setArrastando(false);
      const foi = dx * sentido > PUXADA || vx * sentido > IMPULSO;
      if (foi === sentido < 0) abrir();
      else fechar();
    };
    return {
      ehEle: ({ dx, dy }: PanResponderGestureState) =>
        dx * sentido > FOLGA_DO_DEDO && Math.abs(dx) > Math.abs(dy),
      pegar() {
        setAberto(true);
        setArrastando(true);
      },
      levar: ({ dx }: PanResponderGestureState) =>
        falta.set(Math.min(Math.max(saida + dx, 0), LARGURA_DO_PAINEL)),
      soltar,
    };
  }

  /** Para o que é todo arrastável: vale também com o dedo em cima de um botão. */
  function emTudo({ ehEle, pegar, levar, soltar }: ReturnType<typeof criarArrasto>) {
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesto) => ehEle(gesto),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: pegar,
      onPanResponderMove: (_, gesto) => levar(gesto),
      onPanResponderRelease: (_, gesto) => soltar(gesto),
      onPanResponderTerminate: (_, gesto) => soltar(gesto),
    }).panHandlers;
  }

  /**
   * Para uma superfície com botões e texto que rola: o dedo que encosta num botão é dele, e o que
   * começa na vertical é da rolagem até soltar.
   */
  function foraDosBotoes({ ehEle, pegar, levar, soltar }: ReturnType<typeof criarArrasto>) {
    let gestoDe: "ninguém" | "painel" | "rolagem" = "ninguém";
    const encerrar = (gesto: PanResponderGestureState) => gestoDe === "painel" && soltar(gesto);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => gestoDe !== "painel",
      onPanResponderGrant: () => {
        gestoDe = "ninguém";
      },
      onPanResponderMove: (_, gesto) => {
        const andou = Math.max(Math.abs(gesto.dx), Math.abs(gesto.dy)) > FOLGA_DO_DEDO;
        if (gestoDe === "ninguém" && andou) {
          gestoDe = ehEle(gesto) ? "painel" : "rolagem";
          if (gestoDe === "painel") pegar();
        }
        if (gestoDe === "painel") levar(gesto);
      },
      onPanResponderRelease: (_, gesto) => encerrar(gesto),
      onPanResponderTerminate: (_, gesto) => encerrar(gesto),
    }).panHandlers;
  }

  const [arrastos] = useState(() => ({
    puxador: emTudo(criarArrasto(-1)),
    superficie: foraDosBotoes(criarArrasto(-1)),
    painel: emTudo(criarArrasto(1)),
  }));
  return {
    aberto,
    /** O que está no painel não ouve o toque: ele é do arrasto, ou é a sobra do que abriu. */
    surdo: arrastando || recemAberto,
    falta,
    abrir: abrirPorToque,
    fechar,
    sumir,
    arrastos,
  };
}
