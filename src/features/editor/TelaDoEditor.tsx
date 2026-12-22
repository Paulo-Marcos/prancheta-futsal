import type { Href } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Painel } from "@/compartilhado/controles/Painel";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo } from "@/compartilhado/controles/Topo";
import { encaixarQuadra, type Area } from "@/compartilhado/quadra/enquadramento";
import { alturas, cores } from "@/compartilhado/tema/tema";
import { acharPassoPerdido, arrematar, semPassosEmBranco } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import { FilaDePassos } from "./FilaDePassos";
import { fraseDaSaida } from "./fraseDaSaida";
import { NaoSalvou, SairSemSalvar } from "./janelas";
import { JanelasDaEdicao, type Janela } from "./JanelasDaEdicao";
import { PainelDaBola } from "./PainelDaBola";
import { PainelDoInicio } from "./PainelDoInicio";
import { PainelDoPasso } from "./PainelDoPasso";
import { QuadraDoEditor } from "./QuadraDoEditor";
import { useEdicao } from "./useEdicao";
import { useGestos } from "./useGestos";
import { useSaidaProtegida } from "./useSaidaProtegida";

type Props = {
  tatica: Tatica;
  /** Ainda não está guardada em lugar nenhum. */
  nova: boolean;
  volta?: { para: Href; nome: string };
  /** Diz se guardou. */
  aoSalvar: (tatica: Tatica) => Promise<boolean>;
  /** Tudo salvo, ou nada a salvar: hora de sair do editor. */
  aoConcluir: () => void;
};

/** Altura do painel mais alto do editor em tela baixa. A quadra fica com o resto e não pula. */
const PAINEL_DO_EDITOR = 316;

export function TelaDoEditor({ tatica: original, nova, volta, aoSalvar, aoConcluir }: Props) {
  const margens = useSafeAreaInsets();
  const edicao = useEdicao(original);
  const gestos = useGestos(edicao);
  const { modo, escolhida, agir } = gestos;
  const { tatica, variante, desenho, passo, total } = edicao;
  const [area, setArea] = useState<Area | null>(null);
  const [janela, setJanela] = useState<Janela | "naoSalvou" | null>(null);
  const [peloTeclado, setPeloTeclado] = useState(false);
  const botaoCurvar = useRef<ComponentRef<typeof View>>(null);
  const principal = useRef<ComponentRef<typeof View>>(null);
  const salvando = useRef(false);

  const mudou = nova || feito(tatica) !== feito(original);
  const saida = useSaidaProtegida(mudou);
  const { alturaMaxima, encolheu } = encaixarQuadra(area, PAINEL_DO_EDITOR);

  async function salvar(): Promise<boolean> {
    if (salvando.current) return false;
    const perdido = acharPassoPerdido(tatica);
    if (perdido) {
      edicao.abrir(perdido.varianteId, perdido.passo);
      gestos.recomecar(`O passo ${perdido.passo} só tem ${perdido.so}. Mova uma peça.`);
      return false;
    }
    salvando.current = true;
    const guardou = await aoSalvar(arrematar(tatica));
    salvando.current = false;
    if (!guardou) setJanela("naoSalvou");
    return guardou;
  }

  async function concluir() {
    if (mudou && !(await salvar())) return;
    saida.liberar();
    aoConcluir();
  }

  async function salvarESair() {
    if (await salvar()) saida.sair();
    else saida.ficar();
  }

  function avancar() {
    const recado = edicao.avancar();
    if (recado) agir(recado);
    else gestos.recomecar();
  }

  const medir = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setArea({ largura: layout.width, altura: layout.height });

  return (
    <View
      style={estilos.tela}
      onKeyDownCapture={() => setPeloTeclado(true)}
      onKeyDown={({ nativeEvent }) => nativeEvent.key === "Escape" && agir()}
      onStartShouldSetResponderCapture={() => {
        setPeloTeclado(false);
        return false;
      }}
    >
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        <Topo
          titulo={tatica.nome}
          apoio={variante.nome}
          volta={volta}
          trocar={
            tatica.variantes.length > 1
              ? {
                  rotulo: `${tatica.nome}, variante ${variante.nome}. Trocar`,
                  aoTocar: () => setJanela("variantes"),
                }
              : undefined
          }
          acao={
            <Pressable role="button" onPress={() => void concluir()} style={estilos.concluir}>
              <Texto peso={700} cor={cores.cartao}>
                Concluir
              </Texto>
            </Pressable>
          }
        />
        <ScrollView
          contentContainerStyle={estilos.conteudo}
          onLayout={medir}
          testID="conteudo"
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          <QuadraDoEditor
            desenho={desenho}
            passo={passo}
            modo={modo}
            escolhida={escolhida}
            alturaMaxima={alturaMaxima}
            aoTocar={gestos.tocar}
            aoMover={gestos.mover}
            aoCurvar={gestos.curvarAte}
            aoDarABola={gestos.darABola}
            aoTerminarCurva={() => {
              edicao.fecharGrupo();
              agir();
              // A alça some, e o foco cairia na página.
              botaoCurvar.current?.focus();
            }}
            peloTeclado={peloTeclado}
          />
          <Painel style={encolheu ? estilos.painelBaixo : estilos.painel}>
            <FilaDePassos
              total={total}
              passo={passo}
              aoIrPara={(alvo) => gestos.recomecar(edicao.irPara(alvo))}
              podeDesfazer={edicao.mudancas > 0}
              aoDesfazer={() => {
                agir();
                edicao.desfazer();
                // Sem mais o que desfazer, este botão se apaga e o foco cairia na página.
                if (peloTeclado && edicao.mudancas === 1) principal.current?.focus();
              }}
              aoAbrirOpcoes={() => setJanela("passo")}
            />
            {modo === "bola" ? (
              <PainelDaBola peloTeclado={peloTeclado} aoCancelar={() => agir()} />
            ) : (
              <>
                {passo === 0 ? (
                  <PainelDoInicio desenho={desenho} aviso={gestos.aviso} aoMudar={edicao.mudar} />
                ) : (
                  <PainelDoPasso
                    passo={desenho.passos[passo - 1]}
                    gestos={gestos}
                    peloTeclado={peloTeclado}
                    botaoCurvar={botaoCurvar}
                  />
                )}
                <Botao ref={principal} aoTocar={avancar} style={estilos.principal}>
                  {total === 0 ? "Gravar o primeiro passo" : "Próximo passo"}
                </Botao>
              </>
            )}
          </Painel>
        </ScrollView>
      </Coluna>
      {janela !== "naoSalvou" && (
        <JanelasDaEdicao aberta={janela} aoAbrir={setJanela} edicao={edicao} gestos={gestos} />
      )}
      {saida.pedindo && (
        <SairSemSalvar
          perda={fraseDaSaida(original, semPassosEmBranco(tatica), nova)}
          aoSalvar={() => void salvarESair()}
          aoFicar={saida.ficar}
          aoDescartar={saida.sair}
        />
      )}
      {janela === "naoSalvou" && <NaoSalvou aoFechar={() => setJanela(null)} />}
    </View>
  );
}

/** Texto que ainda não pode ser salvo já é mudança; abrir um passo em branco, não. */
function feito(tatica: Tatica): string {
  return JSON.stringify(semPassosEmBranco(tatica).variantes);
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  concluir: {
    minHeight: alturas.toque,
    paddingHorizontal: 14,
    borderRadius: 12,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  conteudo: { flexGrow: 1 },
  painel: { gap: 14 },
  painelBaixo: { gap: 10, paddingTop: 12, paddingBottom: 12 },
  principal: { marginTop: "auto" },
});
