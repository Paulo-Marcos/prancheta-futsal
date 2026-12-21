import { useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import Svg from "react-native-svg";
import { ehAdversario, type Desenho, type Peca, type Posicao } from "@/dominio/jogada/jogada";
import { animacaoDaJogada } from "@/dominio/jogada/trajetoria";
import type { Ponto } from "@/dominio/quadra/medidas";
import { Chao } from "./Chao";
import { coresDaQuadra } from "./cores";
import { DesenhoDaBola } from "./DesenhoDaBola";
import { DesenhoDaPeca } from "./DesenhoDaPeca";
import { METADE_DE_ATAQUE, pontoDoToque, viewBoxDe } from "./enquadramento";
import { PontoCombinado, ToqueDoAtleta, type Marca } from "./MarcaDoToque";
import { PecaAnimada } from "./PecaAnimada";
import { Bloqueio, Setas } from "./Setas";

type Props = {
  desenho: Desenho;
  /** Passo cujas setas e bloqueio aparecem. Zero é a posição inicial. */
  passo: number;
  /** Onde as peças estão agora, em passos. Quem anima é a tela; a quadra só segue. */
  tempo: SharedValue<number>;
  voce: Posicao | null;
  /** O que a quadra mostra, para quem não vê o desenho. */
  rotulo: string;
  comSetas?: boolean;
  marca?: Marca | null;
  aoTocar?: (ponto: Ponto) => void;
};

/**
 * Quadra que anima. De baixo para cima: chão, adversários, setas, bloqueio, nossas peças e bola,
 * para a bola nunca sumir e a seta nunca cobrir uma letra.
 */
export function Quadra(props: Props) {
  const { desenho, passo, tempo, voce, rotulo, comSetas = true, marca, aoTocar } = props;
  const [largura, setLargura] = useState(0);
  const pixelsPorMetro = largura / METADE_DE_ATAQUE.largura;

  const camadas = useMemo(() => camadasDe(desenho), [desenho]);
  const peca = ({ id, amostras }: Camada) => (
    <PecaAnimada key={id} amostras={amostras} tempo={tempo} pixelsPorMetro={pixelsPorMetro}>
      {id === "bola" ? <DesenhoDaBola /> : <DesenhoDaPeca peca={id} voce={voce} />}
    </PecaAnimada>
  );
  const medir = (evento: LayoutChangeEvent) => setLargura(evento.nativeEvent.layout.width);
  const tocar = ({ nativeEvent }: GestureResponderEvent) =>
    aoTocar?.(pontoDoToque({ x: nativeEvent.locationX, y: nativeEvent.locationY }, largura));

  return (
    <View style={estilos.quadra} onLayout={medir} testID="quadra">
      <View accessible role="img" aria-label={rotulo} style={estilos.tudo}>
        <Folha>
          <Chao />
        </Folha>
        {largura > 0 && (
          <>
            {camadas.adversarios.map(peca)}
            <Folha>
              {comSetas && <Setas desenho={desenho} passo={passo} voce={voce} />}
              <Bloqueio desenho={desenho} passo={passo} voce={voce} />
              {marca && <PontoCombinado {...marca} />}
            </Folha>
            {camadas.nossas.map(peca)}
            {peca(camadas.bola)}
            {marca && (
              <Folha>
                <ToqueDoAtleta {...marca} />
              </Folha>
            )}
          </>
        )}
      </View>
      {aoTocar && (
        <View
          style={estilos.tudo}
          testID="area-de-toque"
          onStartShouldSetResponder={() => true}
          onResponderRelease={tocar}
        />
      )}
    </View>
  );
}

function Folha({ children }: { children: ReactNode }) {
  return (
    <Svg style={estilos.tudo} width="100%" height="100%" viewBox={viewBoxDe(METADE_DE_ATAQUE)}>
      {children}
    </Svg>
  );
}

type Camada = { id: Peca | "bola"; amostras: ReturnType<typeof animacaoDaJogada> };

function camadasDe(desenho: Desenho) {
  const camada = (id: Peca | "bola"): Camada => ({ id, amostras: animacaoDaJogada(desenho, id) });
  const pecas = Object.keys(desenho.inicio.pecas) as Peca[];
  return {
    adversarios: pecas.filter(ehAdversario).map(camada),
    nossas: pecas.filter((peca) => !ehAdversario(peca)).map(camada),
    bola: camada("bola"),
  };
}

const estilos = StyleSheet.create({
  quadra: {
    width: "100%",
    aspectRatio: METADE_DE_ATAQUE.largura / METADE_DE_ATAQUE.altura,
    overflow: "hidden",
    backgroundColor: coresDaQuadra.entorno,
  },
  tudo: { ...StyleSheet.absoluteFill },
});
