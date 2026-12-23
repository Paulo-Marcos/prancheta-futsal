import type { Href } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Painel } from "@/compartilhado/controles/Painel";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo } from "@/compartilhado/controles/Topo";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import { JanelasDaGravacao } from "@/compartilhado/gravacao/JanelasDaGravacao";
import type { GuardaDoRascunho } from "@/compartilhado/lugar/useGuarda";
import { alturas, cores } from "@/compartilhado/tema/tema";
import { parteDe } from "@/dominio/jogada/jogada";
import { acharPassoPerdido, arrematar, semPassosEmBranco } from "@/dominio/tatica/criar";
import { limparTatica } from "@/dominio/tatica/limparTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { FilaDePassos } from "./FilaDePassos";
import { fraseDaSaida } from "./fraseDaSaida";
import { JanelasDaEdicao, type Janela } from "./JanelasDaEdicao";
import { LinhaDoPainel } from "./LinhaDoPainel";
import { PainelDaBola } from "./PainelDaBola";
import { PainelDoInicio } from "./PainelDoInicio";
import { PainelDoPasso } from "./PainelDoPasso";
import { QuadraDoEditor } from "./QuadraDoEditor";
import { useEdicao } from "./useEdicao";
import { useGestos } from "./useGestos";
import { useGravacao, type Resultado } from "@/compartilhado/gravacao/useGravacao";

type Props = {
  tatica: Tatica;
  /** Ainda não está guardada em lugar nenhum. */
  nova: boolean;
  /** O que a pessoa já tinha mudado nela e não chegou à equipe: a edição continua daqui. */
  rascunho?: Tatica;
  /** Presente na equipe: cada mudança já fica no aparelho. */
  guarda?: GuardaDoRascunho<Tatica>;
  /** A que abre primeiro. Sem ela, ou se ela não existe mais, a principal. */
  varianteInicial?: string;
  volta?: { para: Href; nome: string };
  /** Diz se guardou. */
  aoSalvar: (tatica: Tatica) => Promise<boolean>;
  /** Tudo salvo, ou nada a salvar: hora de sair do editor. */
  aoConcluir: () => void;
};

/** Altura do painel mais alto do editor. A quadra fica com o resto e não pula. */
const PAINEL_DO_EDITOR = 316;

export function TelaDoEditor(props: Props) {
  const { tatica: original, nova, rascunho, guarda, varianteInicial, volta } = props;
  const { aoSalvar, aoConcluir } = props;
  const margens = useSafeAreaInsets();
  const edicao = useEdicao(rascunho ?? original, varianteInicial);
  const gestos = useGestos(edicao);
  const { modo, escolhida, agir } = gestos;
  const { tatica, variante, desenho, passo, total } = edicao;
  const [janela, setJanela] = useState<Janela | null>(null);
  const { peloTeclado, ouvir } = usePeloTeclado();
  const botaoCurvar = useRef<ComponentRef<typeof View>>(null);
  const botaoDoTexto = useRef<ComponentRef<typeof View>>(null);
  const principal = useRef<ComponentRef<typeof View>>(null);

  // Na quadra inteira a altura vale mais para a quadra: cada metro do campo tem metade dos pixels.
  const baixo = parteDe(desenho) === "inteira";

  const mudou = nova || rascunho !== undefined || feito(tatica) !== feito(original);
  const gravacao = useGravacao({
    valor: tatica,
    mudou,
    gravar,
    aoConcluir,
    rascunho: guarda,
    // Voltar com uma folha aberta só a fecha: ninguém está saindo, e não há o que perguntar.
    recuar: janela === null ? undefined : () => setJanela(null),
  });

  async function gravar(): Promise<Resultado> {
    // O passo que só tem o que não se vê conta como em branco.
    const limpa = limparTatica(tatica);
    const perdido = acharPassoPerdido(limpa);
    if (!perdido) return (await aoSalvar(arrematar(limpa))) ? "guardou" : "recusou";
    edicao.abrir(perdido.varianteId, perdido.passo);
    gestos.recomecar(`O passo ${perdido.passo} só tem ${perdido.so}. Mova uma peça.`);
    return "falta";
  }

  function terminarCurva() {
    edicao.fecharGrupo();
    agir();
    // A alça some, e o foco cairia na página.
    botaoCurvar.current?.focus();
  }

  /** O Esc de uma folha aberta também passa por aqui, e é só dela. */
  function cancelar() {
    if (janela || gravacao.falhou || gravacao.saindo) return;
    if (modo === "curvar") return terminarCurva();
    // Com uma peça escolhida, a linha única não mostra o texto do passo.
    if (baixo && modo === "mover" && escolhida) return gestos.largarPeca();
    agir();
  }

  /** O que se escreve em cada ida à folha é uma mudança só, separada da ida anterior. */
  function abrirTexto() {
    edicao.fecharGrupo();
    setJanela("texto");
  }

  function avancar() {
    const recado = edicao.avancar();
    if (recado) agir(recado);
    else gestos.recomecar();
  }

  const botaoPrincipal = (
    <Botao ref={principal} aoTocar={avancar} style={estilos.principal}>
      {total === 0 ? "Gravar o primeiro passo" : "Próximo passo"}
    </Botao>
  );

  return (
    <View
      style={estilos.tela}
      {...ouvir}
      onKeyDown={({ nativeEvent }) => nativeEvent.key === "Escape" && cancelar()}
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
            <Pressable role="button" onPress={gravacao.concluir} style={estilos.concluir}>
              <Texto peso={700} cor={cores.cartao}>
                {gravacao.salvando ? "Salvando…" : "Concluir"}
              </Texto>
            </Pressable>
          }
        />
        <ScrollView
          contentContainerStyle={estilos.conteudo}
          bounces={false}
          keyboardShouldPersistTaps="handled"
        >
          <QuadraDoEditor
            desenho={desenho}
            passo={passo}
            modo={modo}
            escolhida={escolhida}
            aoTocar={gestos.tocar}
            aoMover={gestos.mover}
            aoCurvar={gestos.curvarAte}
            aoDarABola={gestos.darABola}
            aoTerminarCurva={terminarCurva}
            peloTeclado={peloTeclado}
          />
          <Painel style={baixo ? estilos.baixo : estilos.painel} testID="painel-do-editor">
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
            {baixo ? (
              <>
                <LinhaDoPainel
                  desenho={desenho}
                  passo={passo}
                  gestos={gestos}
                  peloTeclado={peloTeclado}
                  botaoCurvar={botaoCurvar}
                  botaoDoTexto={botaoDoTexto}
                  aoMudar={edicao.mudar}
                  aoAbrirTexto={abrirTexto}
                />
                {modo === "bola" ? (
                  <Botao tipo="secundario" aoTocar={() => agir()}>
                    Cancelar
                  </Botao>
                ) : (
                  botaoPrincipal
                )}
              </>
            ) : modo === "bola" ? (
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
                {botaoPrincipal}
              </>
            )}
          </Painel>
        </ScrollView>
      </Coluna>
      <JanelasDaEdicao
        aberta={janela}
        aoAbrir={setJanela}
        edicao={edicao}
        gestos={gestos}
        ajuda={baixo ? ajudar(passo, peloTeclado) : undefined}
        aoSairDoTexto={() => peloTeclado && botaoDoTexto.current?.focus()}
      />
      <JanelasDaGravacao
        gravacao={gravacao}
        perda={() => fraseDaSaida(original, semPassosEmBranco(tatica), nova)}
      />
    </View>
  );
}

/** No painel baixo não cabe a orientação, e ela vai para as opções do passo. */
function ajudar(passo: number, peloTeclado: boolean): string {
  if (peloTeclado) return "As setas movem a peça ou a curva. Enter confirma, Esc cancela.";
  return passo === 0
    ? "Arraste as peças. Toque em uma para dar a bola."
    : "Arraste uma peça ou toque nela para escolher.";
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
  painel: { minHeight: PAINEL_DO_EDITOR },
  baixo: { paddingTop: 10, paddingBottom: 16 },
  principal: { marginTop: "auto" },
});
