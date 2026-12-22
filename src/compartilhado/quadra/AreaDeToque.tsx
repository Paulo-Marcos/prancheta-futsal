import { useRef, useState, type ComponentRef } from "react";
import { StyleSheet, View, type GestureResponderEvent, type KeyDownEvent } from "react-native";
import { descreverLugar } from "@/dominio/quadra/lugar";
import { QUADRA, type Ponto } from "@/dominio/quadra/medidas";
import { useFocoAoAbrir } from "../controles/useFocoAoAbrir";
import { pontoDoToque } from "./enquadramento";
import { Folha } from "./Folha";
import { Mira } from "./Mira";

export type Toque = {
  aoTocar: (ponto: Ponto) => void;
  /** Onde a mira nasce para quem responde pelo teclado. */
  inicioDaMira: Ponto;
  /** Avisa quando a mira aparece ou some, para a tela explicar como se usa. */
  aoMirar?: (mirando: boolean) => void;
  /** Quem já vinha pelo teclado segue daqui, sem procurar a quadra de novo. */
  comFoco?: boolean;
};
type Props = Toque & { larguraEmPixels: number };

/** Mais do que isto entre encostar e soltar é rolagem, não resposta. */
const FOLGA_DO_DEDO = 10;
/** Meio metro por tecla: fino para os dois metros de tolerância, e segurar a tecla corre. */
const PASSO_DA_MIRA = 0.5;
const SETAS: Record<string, Ponto> = {
  ArrowLeft: [-PASSO_DA_MIRA, 0],
  ArrowRight: [PASSO_DA_MIRA, 0],
  ArrowUp: [0, -PASSO_DA_MIRA],
  ArrowDown: [0, PASSO_DA_MIRA],
};

/** Recebe a resposta na quadra, pelo dedo ou pela mira do teclado, e a devolve em metros. */
export function AreaDeToque(props: Props) {
  const { larguraEmPixels, aoTocar, inicioDaMira, aoMirar, comFoco = false } = props;
  const area = useRef<ComponentRef<typeof View>>(null);
  const encosto = useRef<{ x: number; y: number } | null>(null);
  // O clique também dá foco; a mira só interessa a quem chegou pelo teclado.
  const peloDedo = useRef(false);
  const [movida, setMovida] = useState<Ponto | null>(null);
  const mira = movida ?? inicioDaMira;
  const [mirando, setMirando] = useState(false);

  useFocoAoAbrir(area, comFoco);

  function mostrarMira(mostrar: boolean) {
    if (mostrar === mirando) return;
    setMirando(mostrar);
    aoMirar?.(mostrar);
  }

  function encostar({ nativeEvent }: GestureResponderEvent) {
    peloDedo.current = true;
    mostrarMira(false);
    encosto.current = { x: nativeEvent.pageX, y: nativeEvent.pageY };
  }

  function soltar({ nativeEvent }: GestureResponderEvent) {
    const de = encosto.current;
    encosto.current = null;
    if (!de) return;
    const arrasto = Math.hypot(nativeEvent.pageX - de.x, nativeEvent.pageY - de.y);
    if (arrasto > FOLGA_DO_DEDO) return;
    const { locationX: x, locationY: y } = nativeEvent;
    aoTocar(pontoDoToque({ x, y }, larguraEmPixels));
  }

  function teclar(evento: KeyDownEvent) {
    const { key, repeat } = evento.nativeEvent;
    const seta = SETAS[key];
    if (seta) {
      evento.preventDefault();
      setMovida(dentroDaQuadra([mira[0] + seta[0], mira[1] + seta[1]]));
      mostrarMira(true);
    } else if (key === "Enter" && mirando && !repeat) {
      evento.preventDefault();
      aoTocar(mira);
    }
  }

  return (
    <View
      ref={area}
      testID="area-de-toque"
      style={StyleSheet.absoluteFill}
      accessible
      tabIndex={0}
      role="slider"
      aria-label="Mira"
      aria-valuemin={0}
      aria-valuemax={QUADRA.largura}
      aria-valuenow={mira[0]}
      aria-valuetext={descreverLugar(mira)}
      onFocus={() => mostrarMira(!peloDedo.current)}
      onBlur={() => {
        peloDedo.current = false;
        setMovida(null);
        mostrarMira(false);
      }}
      onKeyDown={teclar}
      onStartShouldSetResponder={() => true}
      onResponderGrant={encostar}
      onResponderRelease={soltar}
    >
      {mirando && (
        <Folha>
          <Mira ponto={mira} />
        </Folha>
      )}
    </View>
  );
}

function dentroDaQuadra([x, y]: Ponto): Ponto {
  const entre = (valor: number, teto: number) => Math.min(Math.max(valor, 0), teto);
  return [entre(x, QUADRA.largura), entre(y, QUADRA.meioCampo)];
}
