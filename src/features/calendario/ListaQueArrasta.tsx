import { useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type GestureResponderEvent, type ViewStyle } from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { Icone } from "@/compartilhado/controles/Icone";
import { alturas, cores } from "@/compartilhado/tema/tema";

/** Toda linha tem a mesma altura: é o que diz, sem medir nada, por cima de qual o dedo está. */
export const ALTURA_DA_LINHA = 60;
const PASSO = ALTURA_DA_LINHA + 8;
/** Menos do que isto entre encostar e soltar é toque, não arrasto. */
const FOLGA_DO_DEDO = 6;
/** Sem isto o navegador rola a lista em vez de levar a linha. */
const SEM_ROLAGEM = { touchAction: "none", userSelect: "none" } as ViewStyle;

type Linha = { id: string; nome: string };
type Props<T extends Linha> = {
  linhas: readonly T[];
  children: (linha: T) => ReactNode;
  aoMover: (id: string, para: number) => void;
  /** Tocou na alça sem arrastar. */
  aoTocar: (id: string) => void;
  /** Para a lista em volta parar de rolar enquanto o dedo leva uma linha. */
  aoArrastar: (arrastando: boolean) => void;
};

/** `de` é a posição de onde a linha saiu; `dy`, quanto o dedo andou desde então, em pixels. */
type Arrasto = { de: number; dy: number };

/** Muda a ordem com o dedo, pela alça. Pelo teclado, as setas na alça fazem o mesmo. */
export function ListaQueArrasta<T extends Linha>(props: Props<T>) {
  const { linhas, children, aoMover, aoTocar, aoArrastar } = props;
  const semMovimento = useReducedMotion();
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);
  // Num gesto rápido, a pessoa solta antes de a tela se redesenhar: quem sabe onde o dedo está é isto.
  const naMao = useRef<Arrasto | null>(null);
  const destino = arrasto && acharDestino(arrasto, linhas.length);

  function levar(de: number, dy: number) {
    if (naMao.current === null) aoArrastar(true);
    naMao.current = { de, dy };
    setArrasto(naMao.current);
  }

  /** A ordem muda no mesmo desenho em que a linha deixa de seguir o dedo: nada pula. */
  function soltar(id: string | null) {
    const ultimo = naMao.current;
    if (ultimo === null) return;
    naMao.current = null;
    setArrasto(null);
    aoArrastar(false);
    const para = acharDestino(ultimo, linhas.length);
    if (id !== null && para !== ultimo.de) aoMover(id, para);
  }

  return (
    <View role="list" style={estilos.lista}>
      {linhas.map((linha, i) => {
        const levada = arrasto?.de === i;
        const translateY = levada ? arrasto.dy : desviar(i, arrasto?.de ?? null, destino);
        const desliza = arrasto !== null && !levada && !semMovimento;
        return (
          <Animated.View
            key={linha.id}
            testID={`linha-${linha.id}`}
            role="listitem"
            style={[
              estilos.linha,
              { transform: [{ translateY }] },
              { transitionProperty: "transform", transitionDuration: desliza ? 120 : 0 },
              levada && estilos.levada,
            ]}
          >
            <Alca
              nome={linha.nome}
              levada={levada}
              aoLevar={(dy) => levar(i, dy)}
              aoSoltar={() => soltar(linha.id)}
              aoLargar={() => soltar(null)}
              aoTocar={() => aoTocar(linha.id)}
              aoAndar={(passo) => aoMover(linha.id, i + passo)}
            />
            {children(linha)}
          </Animated.View>
        );
      })}
    </View>
  );
}

function acharDestino({ de, dy }: Arrasto, total: number): number {
  return Math.min(Math.max(de + Math.round(dy / PASSO), 0), total - 1);
}

/** As linhas entre a origem e o destino abrem lugar para a que está no dedo. */
function desviar(i: number, de: number | null, para: number | null): number {
  if (de === null || para === null) return 0;
  if (i > de && i <= para) return -PASSO;
  if (i < de && i >= para) return PASSO;
  return 0;
}

type AlcaProps = {
  nome: string;
  levada: boolean;
  aoLevar: (dy: number) => void;
  aoSoltar: () => void;
  /** O sistema tomou o toque: a linha volta para onde estava. */
  aoLargar: () => void;
  aoTocar: () => void;
  aoAndar: (passo: -1 | 1) => void;
};

type Pegada = { dedo: string | number; y: number; arrastou: boolean };

function Alca({ nome, levada, aoLevar, aoSoltar, aoLargar, aoTocar, aoAndar }: AlcaProps) {
  const pegada = useRef<Pegada | null>(null);

  function pegar({ nativeEvent: { identifier, pageY } }: GestureResponderEvent) {
    pegada.current = { dedo: identifier, y: pageY, arrastou: false };
    // No Android, é o que impede a lista de tomar o gesto para rolar.
    return true;
  }

  function levar({ nativeEvent }: GestureResponderEvent) {
    const atual = pegada.current;
    if (!atual) return;
    // Um segundo dedo na tela não pode puxar a linha para ele.
    const dedo = nativeEvent.touches?.find(({ identifier }) => identifier === atual.dedo);
    if (!dedo && nativeEvent.identifier !== atual.dedo) return;
    const dy = (dedo ?? nativeEvent).pageY - atual.y;
    if (!atual.arrastou && Math.abs(dy) < FOLGA_DO_DEDO) return;
    atual.arrastou = true;
    aoLevar(dy);
  }

  function terminar(aoTerminar: () => void) {
    pegada.current = null;
    aoTerminar();
  }

  return (
    <View
      accessible
      role="button"
      aria-label={`Mover ${nome}`}
      tabIndex={0}
      style={[estilos.alca, SEM_ROLAGEM]}
      onKeyDown={(evento) => {
        const { key } = evento.nativeEvent;
        const passo = PASSO_DA_TECLA[key];
        if (passo === undefined && key !== "Enter" && key !== " ") return;
        evento.preventDefault();
        if (passo === undefined) aoTocar();
        else aoAndar(passo);
      }}
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={pegar}
      onResponderMove={levar}
      onResponderRelease={() => terminar(pegada.current?.arrastou ? aoSoltar : aoTocar)}
      onResponderTerminate={() => terminar(aoLargar)}
    >
      <Icone nome="alca" cor={levada ? cores.azul : cores.suave} tamanho={22} espessura={2.2} />
    </View>
  );
}

const PASSO_DA_TECLA: Record<string, -1 | 1> = { ArrowUp: -1, ArrowDown: 1 };

const estilos = StyleSheet.create({
  lista: { gap: PASSO - ALTURA_DA_LINHA },
  linha: {
    height: ALTURA_DA_LINHA,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    backgroundColor: cores.cartao,
    boxShadow: "0 1px 2px rgba(12,27,51,0.08)",
  },
  levada: { zIndex: 1, boxShadow: `0 0 0 2px ${cores.azul}, 0 10px 24px rgba(12,27,51,0.2)` },
  alca: {
    width: alturas.toque,
    height: ALTURA_DA_LINHA,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
