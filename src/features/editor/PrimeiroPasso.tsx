import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Icone } from "@/compartilhado/controles/Icone";
import { Painel } from "@/compartilhado/controles/Painel";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import type { Tarefa } from "@/compartilhado/guia";
import { cores, DESTAQUE } from "@/compartilhado/tema/tema";
import { abrirPasso, moverPeca, passarBola } from "@/dominio/jogada/edicao";
import type { Peca } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import { DicaDaMao } from "./DicaDaMao";
import { Ferramentas } from "./Ferramentas";
import { Passo } from "./FilaDePassos";
import { QuadraDoEditor } from "./QuadraDoEditor";

/** O que falta fazer: a corrida, escolher quem recebe, dar a bola. */
type Falta = "arrastar" | "escolher" | "dar" | "nada";

const semAcao = () => undefined;

/**
 * O editor com uma tarefa de cada vez, para o tutorial: a quadra, a fila de passos e as ferramentas são as
 * dele, e só responde o que a tarefa pede.
 */
export function PrimeiroPasso(props: Tarefa) {
  const { topo, inicio, voce, rumo, recebe, comFoco, aoConcluir } = props;
  const margens = useSafeAreaInsets();
  const [desenho, setDesenho] = useState(() => abrirPasso(inicio));
  const [falta, setFalta] = useState<Falta>("arrastar");
  /** Arrastou de menos, ou foi à ferramenta antes de escolher quem recebe. */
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
    if (falta !== "arrastar") return tecla ? undefined : tocar(recebe);
    const movido = moverPeca(desenho, 1, voce, ponto);
    setDesenho(movido);
    setTropecou(false);
    if (tecla) return;
    if (movido.passos[0]?.movimentos[voce]) seguir("escolher");
    else setTropecou(true);
  }

  function tocar(peca: Peca | null) {
    if (peca === null) return;
    if (falta === "arrastar") return andou ? seguir("escolher") : setTropecou(true);
    if (falta === "escolher") seguir("dar");
  }

  function darABola() {
    if (falta === "escolher") return setTropecou(true);
    setDesenho(passarBola(desenho, 1, recebe));
    seguir("nada");
    marcarMudanca();
  }

  function falar(): string {
    if (falta === "nada") return "É um passo: uma corrida e um passe ao mesmo tempo.";
    if (falta === "escolher") {
      return tropecou
        ? `Quase. Primeiro toque em ${recebe}, depois em Dar a bola.`
        : `Agora o passe: toque em ${recebe} e em Dar a bola.`;
    }
    if (falta === "dar") return "Isso. Agora toque em Dar a bola.";
    if (peloTeclado) {
      return tropecou
        ? "Ela não saiu do lugar. Use as setas e depois Enter."
        : "Mova a peça amarela com as setas e confirme com Enter.";
    }
    return tropecou
      ? "Foi pouco. Segure a peça amarela e arraste mais longe."
      : "Arraste a peça amarela para onde você vai correr.";
  }

  function dizerPorQueNao(): string {
    if (falta === "arrastar") return "Primeiro, mova a peça amarela.";
    return falta === "nada" ? "O passo já está pronto." : "Agora é a vez do passe.";
  }

  return (
    <View style={estilos.tela} {...ouvir}>
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        {topo}
        <ScrollView contentContainerStyle={estilos.conteudo} bounces={false}>
          <QuadraDoEditor
            desenho={desenho}
            passo={1}
            modo="mover"
            voce={voce}
            so={falta === "arrastar" ? voce : falta === "escolher" ? recebe : null}
            escolhida={falta === "arrastar" || falta === "nada" ? null : recebe}
            aoTocar={tocar}
            aoMover={mover}
            aoCurvar={semAcao}
            aoDarABola={semAcao}
            aoTerminarCurva={semAcao}
            peloTeclado={peloTeclado}
            dica={
              falta === "arrastar" && !andou
                ? (pixelsPorMetro) => (
                    <DicaDaMao
                      de={inicio.inicio.pecas[voce]!}
                      rumo={rumo}
                      pixelsPorMetro={pixelsPorMetro}
                    />
                  )
                : undefined
            }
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
                {falar()}
              </Texto>
            </View>
            <Ferramentas
              // Nasce de novo a cada vez, para o foco de quem usa o teclado chegar nela.
              key={falta}
              tarefa={{
                liberada: falta === "escolher" || falta === "dar",
                porQueNao: dizerPorQueNao(),
              }}
              curvando={false}
              bloqueando={false}
              aoDarABola={darABola}
              aoCurvar={semAcao}
              aoBloquear={semAcao}
              comFoco={peloTeclado && falta === "dar"}
            />
            <Botao
              key={falta === "nada" ? "pronto" : "falta"}
              porQueNao={
                falta === "nada"
                  ? undefined
                  : falta === "arrastar"
                    ? "Falta mover a peça amarela."
                    : "Falta o passe."
              }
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
