import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import { ehAdversario, type Desenho, type Peca, type Posicao } from "@/dominio/jogada/jogada";
import { animacaoDaJogada } from "@/dominio/jogada/trajetoria";
import { AreaDeToque, type Toque } from "./AreaDeToque";
import { Chao } from "./Chao";
import { DesenhoDaBola } from "./DesenhoDaBola";
import { DesenhoDaPeca } from "./DesenhoDaPeca";
import { Folha } from "./Folha";
import { PontoCombinado, ToqueDoAtleta, type Marca } from "./MarcaDoToque";
import { MolduraDaQuadra, type PropsDaMoldura } from "./MolduraDaQuadra";
import { PecaAnimada } from "./PecaAnimada";
import { Bloqueio, Setas } from "./Setas";

type Props = Omit<PropsDaMoldura, "children"> & {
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
  /** Presente quando a quadra espera uma resposta. */
  toque?: Toque;
};

/**
 * Quadra que anima. De baixo para cima: chão, adversários, setas, bloqueio, nossas peças e bola,
 * para a bola nunca sumir e a seta nunca cobrir uma letra.
 */
export function Quadra(props: Props) {
  const {
    medida,
    coberto,
    desenho,
    passo,
    tempo,
    voce,
    rotulo,
    comSetas = true,
    marca,
    toque,
  } = props;
  const { largura } = medida;
  const camadas = useMemo(() => camadasDe(desenho), [desenho]);
  const desenharEm = (pixelsPorMetro: number) => {
    const peca = ({ id, amostras }: Camada) => (
      <PecaAnimada key={id} amostras={amostras} tempo={tempo} pixelsPorMetro={pixelsPorMetro}>
        {id === "bola" ? <DesenhoDaBola /> : <DesenhoDaPeca peca={id} voce={voce} />}
      </PecaAnimada>
    );
    return (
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
    );
  };

  return (
    <MolduraDaQuadra medida={medida} coberto={coberto}>
      {(pixelsPorMetro) => (
        <>
          <View accessible role="img" aria-label={rotulo} style={StyleSheet.absoluteFill}>
            <Folha>
              <Chao parte={medida.parte} />
            </Folha>
            {largura > 0 && desenharEm(pixelsPorMetro)}
          </View>
          {toque && <AreaDeToque larguraEmPixels={largura} {...toque} />}
        </>
      )}
    </MolduraDaQuadra>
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
