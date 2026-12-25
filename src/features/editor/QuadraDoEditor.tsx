import { useReducer, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { Circle, Path } from "react-native-svg";
import { AreaDeToque } from "@/compartilhado/quadra/AreaDeToque";
import { Chao } from "@/compartilhado/quadra/Chao";
import { coresDaQuadra as cor } from "@/compartilhado/quadra/cores";
import { DesenhoDaBola } from "@/compartilhado/quadra/DesenhoDaBola";
import { DesenhoDaPeca } from "@/compartilhado/quadra/DesenhoDaPeca";
import { Folha } from "@/compartilhado/quadra/Folha";
import { MolduraDaQuadra, useMedidaDaQuadra } from "@/compartilhado/quadra/MolduraDaQuadra";
import { Bloqueio, Setas } from "@/compartilhado/quadra/Setas";
import { alturas } from "@/compartilhado/tema/tema";
import { alcaDaCurva } from "@/dominio/jogada/edicao";
import {
  ehAdversario,
  parteDe,
  podeReceber,
  type Bola,
  type Desenho,
  type Peca,
  type Posicao,
} from "@/dominio/jogada/jogada";
import { pontoDaBola, quadroApos } from "@/dominio/jogada/quadro";
import { descreverLugar } from "@/dominio/quadra/lugar";
import {
  dentroDaQuadra,
  distancia,
  prenderBolaNaQuadra,
  RECORTES,
  type Ponto,
} from "@/dominio/quadra/medidas";
import { AlvoDoTeclado } from "./AlvoDoTeclado";
import { AreaDeArrasto } from "./AreaDeArrasto";
import { nomeDaPeca } from "./nomes";
import { PecaSolta, type Alvo, type Arrasto, type EmArrasto } from "./PecaSolta";

/** O que um toque na quadra faz agora. */
export type Modo = "mover" | "curvar" | "bola";

type Props = {
  desenho: Desenho;
  passo: number;
  modo: Modo;
  escolhida: Peca | null;
  /** Encostou numa peça sem arrastar, ou na quadra vazia. */
  aoTocar: (peca: Peca | null) => void;
  aoMover: (peca: Peca, ponto: Ponto, peloTeclado: boolean) => void;
  aoCurvar: (ponto: Ponto, peloTeclado: boolean) => void;
  aoDarABola: (destino: Bola) => void;
  /** Enter na alça: a curva está boa. */
  aoTerminarCurva: () => void;
  /** Quem vem pelo teclado segue para o que acabou de aparecer na quadra. */
  peloTeclado: boolean;
  /** No tutorial, quem a pessoa é. No editor todas são da equipe, e nenhuma é "você". */
  voce?: Posicao | null;
  /** No tutorial, a única peça que responde, mesmo com outra por cima. Dar a bola a outra vale como ponto. */
  so?: Peca | null;
  /** Por cima das peças, sem segurar o toque. */
  dica?: (pixelsPorMetro: number) => ReactNode;
};

type Lugar = [Peca, Ponto];

/**
 * Quadra em que se arrasta. O chão e as setas são desenhados uma vez por mudança; enquanto o dedo
 * leva uma peça, só o transform dela muda.
 */
export function QuadraDoEditor(props: Props) {
  const { desenho, passo, modo, escolhida, peloTeclado, voce = null, so, dica } = props;
  const { aoTocar, aoMover, aoCurvar, aoDarABola, aoTerminarCurva } = props;
  const parte = parteDe(desenho);
  const medida = useMedidaDaQuadra(parte);
  const { largura } = medida;
  const arrasto: Arrasto = useSharedValue<EmArrasto | null>(null);
  // Muda junto com o desenho. Apagar o arrasto à parte faria a peça piscar no lugar antigo.
  const [vez, passarAVez] = useReducer((n: number) => n + 1, 0);
  const quadro = quadroApos(desenho, passo);
  const quemPassa = passo > 0 ? quadroApos(desenho, passo - 1).bola : null;
  const pecas = Object.entries(quadro.pecas) as Lugar[];
  const nossas = pecas.filter(([peca]) => !ehAdversario(peca));
  const adversarios = pecas.filter(([peca]) => ehAdversario(peca));
  const responde = ([peca]: Lugar) => so === undefined || peca === so;
  const ehDestino = (peca: Peca) => podeReceber(desenho, quemPassa, peca);
  const recebem = [...nossas, ...adversarios].filter(([peca]) => ehDestino(peca));
  const alca = modo === "curvar" && escolhida ? alcaDaCurva(desenho, passo, escolhida) : null;
  const dono = typeof quadro.bola === "string" ? quadro.bola : null;

  function soltar(alvo: Alvo, ponto: Ponto) {
    if (alvo === "alca") aoCurvar(ponto, false);
    else aoMover(alvo, ponto, false);
    passarAVez();
  }

  function temAnel(peca: Peca): boolean {
    // Pelo teclado quem aponta é a mira. No tutorial, é a dica.
    if (modo === "bola") {
      return so === undefined && !peloTeclado && peca !== quemPassa && ehDestino(peca);
    }
    return peca === escolhida;
  }

  const desenharCom = (pixelsPorMetro: number) => {
    const comum = { arrasto, vez, pixelsPorMetro };
    const peca = ([id, ponto]: Lugar) => (
      <PecaSolta key={id} id={id} ponto={ponto} {...comum}>
        <DesenhoDaPeca peca={id} voce={voce} />
        {temAnel(id) && <Anel />}
      </PecaSolta>
    );
    return (
      <>
        {adversarios.map(peca)}
        <Folha>
          <Setas desenho={desenho} passo={passo} voce={voce} />
          <Bloqueio desenho={desenho} passo={passo} voce={voce} />
        </Folha>
        {nossas.map(peca)}
        <PecaSolta
          id="bola"
          ponto={pontoDaBola(quadro, parte)}
          presaA={dono ? { peca: dono, ponto: quadro.pecas[dono]! } : undefined}
          {...comum}
        >
          <DesenhoDaBola />
        </PecaSolta>
        {alca && (
          <PecaSolta id="alca" ponto={alca} {...comum}>
            <Alca />
          </PecaSolta>
        )}
        {dica?.(pixelsPorMetro)}
      </>
    );
  };

  const alvosDoTeclado = (pixelsPorMetro: number) => (
    <View id="pecas-da-quadra" style={estilos.alvos}>
      {(modo === "bola" ? recebem : [...nossas, ...adversarios])
        .filter(responde)
        .map(([id, ponto]) => (
          <AlvoDoTeclado
            key={id}
            nome={descrever(id, ponto)}
            ponto={ponto}
            pixelsPorMetro={pixelsPorMetro}
            aoConfirmar={() => (modo === "bola" ? aoDarABola(id) : aoTocar(id))}
            aoAndar={modo === "bola" ? undefined : (destino) => aoMover(id, destino, true)}
            comFoco={peloTeclado && id === so && id === voce}
          />
        ))}
      {alca && (
        <AlvoDoTeclado
          nome="Curva da corrida"
          ponto={alca}
          pixelsPorMetro={pixelsPorMetro}
          aoConfirmar={aoTerminarCurva}
          aoAndar={(destino) => aoCurvar(destino, true)}
          comFoco={peloTeclado}
        />
      )}
    </View>
  );

  function descrever(peca: Peca, ponto: Ponto): string {
    const partes = [nomeDaPeca(peca, parte)];
    if (peca === dono) partes.push("com a bola");
    if (peca === escolhida && modo !== "bola") partes.push("peça escolhida");
    return `${partes.join(", ")}. ${descreverLugar(ponto)}`;
  }

  return (
    <MolduraDaQuadra medida={medida}>
      {(pixelsPorMetro) => {
        const raio = Math.max(
          RAIO_DA_PECA * RECORTES[parte].escala,
          alturas.toque / 2 / pixelsPorMetro,
        );
        return (
          <>
            <View
              accessible
              role="img"
              aria-label={`Quadra em edição, ${passo === 0 ? "posição inicial" : `passo ${passo}`}`}
              style={StyleSheet.absoluteFill}
            >
              <Folha>
                <Chao parte={parte} />
              </Folha>
              {largura > 0 && desenharCom(pixelsPorMetro)}
            </View>
            {modo === "bola" ? (
              <AreaDeToque
                larguraEmPixels={largura}
                aoTocar={(ponto) =>
                  aoDarABola(maisPerto(recebem.filter(responde), ponto, raio)?.[0] ?? ponto)
                }
                inicioDaMira={dentroDaQuadra(pontoDaBola(quadro, parte), parte)}
                comFoco={peloTeclado}
                tom="linha"
                prender={(ponto) => prenderBolaNaQuadra(ponto, parte)}
              />
            ) : (
              <AreaDeArrasto
                arrasto={arrasto}
                vez={vez}
                larguraEmPixels={largura}
                pixelsPorMetro={pixelsPorMetro}
                acharAlvo={(ponto) => {
                  if (alca && distancia(alca, ponto) <= raio) return { alvo: "alca", ponto: alca };
                  const achada = maisPerto(pecas.filter(responde), ponto, raio);
                  return achada && { alvo: achada[0], ponto: achada[1] };
                }}
                aoSoltar={soltar}
                aoTocar={(alvo) => alvo !== "alca" && aoTocar(alvo)}
              />
            )}
            {largura > 0 && alvosDoTeclado(pixelsPorMetro)}
          </>
        );
      }}
    </MolduraDaQuadra>
  );
}

const RAIO_DA_PECA = 1.1;

/** Com peças encostadas, vale a que está mais perto do dedo. */
function maisPerto(lugares: Lugar[], ponto: Ponto, raio: number): Lugar | null {
  const [achada] = lugares
    .filter(([, lugar]) => distancia(lugar, ponto) <= raio)
    .sort(([, a], [, b]) => distancia(a, ponto) - distancia(b, ponto));
  return achada ?? null;
}

/** Branco e tracejado: a peça da vez. Amarelo seria "você". */
function Anel() {
  return (
    <Circle r={1.42} fill="none" stroke={cor.linha} strokeWidth={0.13} strokeDasharray="0.4 0.28" />
  );
}

function Alca() {
  return (
    <>
      <Circle r={0.55} fill={cor.linha} stroke={cor.contorno} strokeWidth={0.12} />
      <Path
        d="M-0.2 0H0.2M0 -0.2V0.2"
        stroke={cor.contorno}
        strokeWidth={0.11}
        strokeLinecap="round"
      />
    </>
  );
}

const estilos = StyleSheet.create({
  alvos: { ...StyleSheet.absoluteFill, pointerEvents: "none" },
});
