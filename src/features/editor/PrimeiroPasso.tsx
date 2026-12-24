import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Circle } from "react-native-svg";
import { Botao } from "@/compartilhado/controles/Botao";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Painel } from "@/compartilhado/controles/Painel";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import type { Tarefa } from "@/compartilhado/guia";
import { coresDaQuadra } from "@/compartilhado/quadra/cores";
import { Folha } from "@/compartilhado/quadra/Folha";
import { cores, DESTAQUE } from "@/compartilhado/tema/tema";
import { abrirPasso, moverPeca, passarBola } from "@/dominio/jogada/edicao";
import type { Bola, Peca } from "@/dominio/jogada/jogada";
import { quadroApos } from "@/dominio/jogada/quadro";
import type { Ponto } from "@/dominio/quadra/medidas";
import { DicaDaMao } from "./DicaDaMao";
import { Ferramentas } from "./Ferramentas";
import { Passo } from "./FilaDePassos";
import { QuadraDoEditor } from "./QuadraDoEditor";

/** O que falta fazer: a corrida, tocar em "Dar a bola", dizer quem recebe. */
type Falta = "arrastar" | "pedir" | "receber" | "nada";

const semAcao = () => undefined;

/**
 * O editor com uma tarefa de cada vez, para o tutorial: a quadra, a fila de passos e as ferramentas são as
 * dele, com os mesmos toques, e só responde o que a tarefa pede.
 */
export function PrimeiroPasso(props: Tarefa) {
  const { topo, inicio, voce, rumo, recebe, comFoco, aoConcluir } = props;
  const margens = useSafeAreaInsets();
  const [desenho, setDesenho] = useState(() => abrirPasso(inicio));
  const [falta, setFalta] = useState<Falta>("arrastar");
  /** Arrastou de menos, foi a quem recebe antes da ferramenta, ou deu a bola a outro. */
  const [tropecou, setTropecou] = useState(false);
  const { peloTeclado, ouvir } = usePeloTeclado(comFoco);
  const { marcarMudanca, ehEco } = useEcoDoToque(true);
  const andou = desenho.passos[0]?.movimentos[voce] !== undefined;

  function seguir(proxima: Falta) {
    setTropecou(false);
    setFalta(proxima);
  }

  /** Quem veio pelo teclado anda de pouco em pouco, e é o Enter que diz que chegou. */
  function mover(_: Peca, ponto: Ponto, tecla: boolean) {
    if (falta !== "arrastar") return setTropecou(true);
    const movido = moverPeca(desenho, 1, voce, ponto);
    setDesenho(movido);
    setTropecou(false);
    if (tecla) return;
    if (movido.passos[0]?.movimentos[voce]) seguir("pedir");
    else setTropecou(true);
  }

  function tocar(peca: Peca | null) {
    if (peca === null) return;
    if (falta === "arrastar" && andou) seguir("pedir");
    else setTropecou(true);
  }

  function darABola(destino: Bola) {
    if (destino !== recebe) return setTropecou(true);
    setDesenho(passarBola(desenho, 1, recebe));
    seguir("nada");
    marcarMudanca();
  }

  const mostrarDica = (pixelsPorMetro: number) =>
    falta === "arrastar" && !andou ? (
      <DicaDaMao de={inicio.inicio.pecas[voce]!} rumo={rumo} pixelsPorMetro={pixelsPorMetro} />
    ) : falta === "receber" ? (
      <AnelDeQuemRecebe em={quadroApos(desenho, 1).pecas[recebe]!} />
    ) : null;

  const frase = dizerFrase({ falta, tropecou, peloTeclado, recebe });

  return (
    <View style={estilos.tela} {...ouvir}>
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        {topo}
        <ScrollView contentContainerStyle={estilos.conteudo} bounces={false}>
          <QuadraDoEditor
            desenho={desenho}
            passo={1}
            modo={falta === "receber" ? "bola" : "mover"}
            voce={voce}
            so={falta === "arrastar" ? voce : falta === "nada" ? null : recebe}
            escolhida={null}
            aoTocar={tocar}
            aoMover={mover}
            aoCurvar={semAcao}
            aoDarABola={darABola}
            aoTerminarCurva={semAcao}
            peloTeclado={peloTeclado}
            dica={mostrarDica}
          />
          <Painel testID="painel-do-editor">
            <View style={estilos.fila}>
              <Passo nome="Início" rotulo="Posição inicial. Agora é o passo 1" aberto={false} />
              <Passo nome="1" rotulo="Passo 1" aberto />
            </View>
            <View style={estilos.tarefa}>
              <Sinal falta={falta} />
              <Texto
                role="heading"
                aria-level={2}
                aria-live="polite"
                tamanho={17}
                peso={600}
                style={estilos.frase}
              >
                {frase}
              </Texto>
            </View>
            <Ferramentas
              // Nasce de novo a cada vez, para o foco de quem usa o teclado chegar nela.
              key={falta}
              tarefa={{
                liberada: falta === "pedir",
                porQueNao: FERRAMENTA_APAGADA[falta],
              }}
              curvando={false}
              bloqueando={false}
              aoDarABola={() => seguir("receber")}
              aoCurvar={semAcao}
              aoBloquear={semAcao}
              comFoco={peloTeclado && falta === "pedir"}
            />
            <Botao
              key={falta === "nada" ? "pronto" : "falta"}
              porQueNao={falta === "nada" ? undefined : PRONTO_APAGADO[falta]}
              aoTocar={() => !ehEco() && aoConcluir(desenho, peloTeclado)}
              comFoco={peloTeclado && falta === "nada"}
              style={falta === "nada" && DESTAQUE}
            >
              Pronto
            </Botao>
          </Painel>
        </ScrollView>
      </Coluna>
    </View>
  );
}

/** O que o leitor de tela ouve no que está apagado. */
const FERRAMENTA_APAGADA: Record<Falta, string> = {
  arrastar: "Primeiro, mova a peça amarela.",
  pedir: "Agora é a vez do passe.",
  receber: "Agora, escolha quem recebe.",
  nada: "O passo já está pronto.",
};
const PRONTO_APAGADO = {
  arrastar: "Falta mover a peça amarela.",
  pedir: "Falta o passe.",
  receber: "Falta escolher quem recebe.",
} as const;

type Momento = { falta: Falta; tropecou: boolean; peloTeclado: boolean; recebe: Peca };

/** Cabe em duas linhas na tela menor. */
function dizerFrase({ falta, tropecou, peloTeclado, recebe }: Momento): string {
  switch (falta) {
    case "arrastar":
      if (peloTeclado) {
        return tropecou
          ? "Ela não saiu do lugar. Use as setas e depois Enter."
          : "Mova a peça amarela com as setas e confirme com Enter.";
      }
      return tropecou
        ? "Foi pouco. Segure a peça amarela e arraste mais longe."
        : "Arraste a peça amarela para onde você vai correr.";
    case "pedir":
      return tropecou
        ? `Quase. Comece por Dar a bola, depois toque em ${recebe}.`
        : "Agora o passe: toque em Dar a bola.";
    case "receber":
      if (tropecou) {
        return `Quase. ${peloTeclado ? "Leve a mira até" : "Toque em"} ${recebe}, com o círculo branco tracejado.`;
      }
      return peloTeclado
        ? `Quem recebe? Leve a mira até ${recebe} e confirme com Enter.`
        : `Quem recebe? Toque em ${recebe}.`;
    case "nada":
      return "É um passo: uma corrida e um passe ao mesmo tempo.";
  }
}

/** Branco, tracejado e por fora do anel de "você", que pode ser a mesma peça. */
function AnelDeQuemRecebe({ em: [cx, cy] }: { em: Ponto }) {
  return (
    <Folha>
      <Circle
        testID="anel-de-quem-recebe"
        cx={cx}
        cy={cy}
        r={1.75}
        fill="none"
        stroke={coresDaQuadra.linha}
        strokeWidth={0.18}
        strokeDasharray="0.55 0.4"
      />
    </Folha>
  );
}

function Sinal({ falta }: { falta: Falta }) {
  const pronto = falta === "nada";
  return (
    <View aria-hidden style={[estilos.sinal, pronto && estilos.pronto]}>
      {pronto ? (
        <Icone nome="certo" tamanho={20} cor={cores.ok} espessura={3} />
      ) : (
        <Texto tamanho={16} peso={800} cor={cores.cartao}>
          {falta === "arrastar" ? 1 : 2}
        </Texto>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1 },
  fila: { flexDirection: "row", gap: 8 },
  // Duas linhas: a quadra não muda de tamanho quando a frase troca.
  tarefa: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12 },
  frase: { flex: 1, lineHeight: 23 },
  sinal: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: cores.azul,
    alignItems: "center",
    justifyContent: "center",
  },
  pronto: { backgroundColor: cores.okFundo },
});
