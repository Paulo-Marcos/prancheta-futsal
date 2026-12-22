import type { Href } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Interruptor } from "@/compartilhado/controles/Interruptor";
import { Painel } from "@/compartilhado/controles/Painel";
import { Texto } from "@/compartilhado/controles/Texto";
import { Topo } from "@/compartilhado/controles/Topo";
import { encaixarQuadra, type Area } from "@/compartilhado/quadra/enquadramento";
import { alturas, cores } from "@/compartilhado/tema/tema";
import {
  alternarBloqueio,
  curvar,
  escreverTexto,
  moverPeca,
  passarBola,
} from "@/dominio/jogada/edicao";
import {
  alternarGoleiro,
  alternarMarcadores,
  temGoleiro,
  temMarcadores,
} from "@/dominio/jogada/formacoes";
import { ehAdversario, ehPosicao, type Bola, type Peca } from "@/dominio/jogada/jogada";
import type { Ponto } from "@/dominio/quadra/medidas";
import { acharPassoSoComTexto, arrematar } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Ferramentas } from "./Ferramentas";
import { FilaDePassos } from "./FilaDePassos";
import { fraseDaSaida } from "./fraseDaSaida";
import { NaoSalvou, NovaVariante, OpcoesDoPasso, SairSemSalvar, TrocaDeVariante } from "./janelas";
import { QuadraDoEditor, type Modo } from "./QuadraDoEditor";
import { useEdicao } from "./useEdicao";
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

type Janela = "passo" | "variante" | "variantes" | "naoSalvou";

export function TelaDoEditor({ tatica: original, nova, volta, aoSalvar, aoConcluir }: Props) {
  const margens = useSafeAreaInsets();
  const edicao = useEdicao(original);
  const { tatica, variante, desenho, passo, total } = edicao;
  const [area, setArea] = useState<Area | null>(null);
  const [modo, setModo] = useState<Modo>("mover");
  const [marcada, setMarcada] = useState<Peca | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [janela, setJanela] = useState<Janela | null>(null);
  const [peloTeclado, setPeloTeclado] = useState(false);
  const [veioDaBola, setVeioDaBola] = useState(false);
  const botaoCurvar = useRef<ComponentRef<typeof View>>(null);
  const principal = useRef<ComponentRef<typeof View>>(null);
  const salvando = useRef(false);

  const mudou = nova || gravavel(tatica) !== gravavel(original);
  const saida = useSaidaProtegida(mudou);
  const { alturaMaxima, encolheu } = encaixarQuadra(area, PAINEL_DO_EDITOR);
  // Desfazer pode tirar da quadra a peça que estava escolhida.
  const escolhida = marcada && desenho.inicio.pecas[marcada] ? marcada : null;
  const noInicio = passo === 0;

  /** Todo gesto apaga o aviso do anterior e deixa o seu, se tiver. */
  function agir(novoAviso: string | null = null, novoModo: Modo = "mover") {
    setVeioDaBola(modo === "bola");
    setAviso(novoAviso);
    setModo(novoModo);
  }

  function trocarDePasso(aoTrocar: () => string | null) {
    agir(aoTrocar());
    setVeioDaBola(false);
    setMarcada(null);
  }

  function tocar(peca: Peca | null) {
    edicao.fecharGrupo();
    agir(null, peca === escolhida ? modo : "mover");
    if (!noInicio) return setMarcada(peca);
    if (peca && !ehAdversario(peca)) edicao.mudar((atual) => passarBola(atual, 0, peca));
  }

  function mover(peca: Peca, ponto: Ponto, tecla: boolean) {
    // Quem arrasta outra peça não está mais curvando esta.
    agir(null, peca === escolhida ? modo : "mover");
    if (!noInicio) setMarcada(peca);
    edicao.mudar(
      (atual) => moverPeca(atual, passo, peca, ponto),
      tecla ? `andar:${peca}` : undefined,
    );
  }

  function curvarAte(ponto: Ponto, tecla: boolean) {
    if (!escolhida) return;
    edicao.mudar(
      (atual) => curvar(atual, passo, escolhida, ponto),
      tecla ? `curvar:${escolhida}` : undefined,
    );
  }

  function darABola(destino: Bola) {
    agir();
    edicao.mudar((atual) => passarBola(atual, passo, destino));
  }

  function ligarCurva() {
    if (modo === "curvar") return agir();
    const corre = escolhida && desenho.passos[passo - 1]?.movimentos[escolhida];
    if (corre) agir(null, "curvar");
    else agir("Arraste a peça antes de curvar a corrida.");
  }

  function bloquear() {
    if (!escolhida || !ehPosicao(escolhida)) return agir("Só atletas da equipe bloqueiam.");
    if (!temMarcadores(desenho)) return agir("Ligue os marcadores no Início para bloquear.");
    agir(null, modo);
    edicao.mudar((atual) => alternarBloqueio(atual, passo, escolhida));
  }

  async function salvar(): Promise<boolean> {
    if (salvando.current) return false;
    const perdido = acharPassoSoComTexto(tatica);
    if (perdido) {
      edicao.abrir(perdido.varianteId, perdido.passo);
      setMarcada(null);
      agir(`O passo ${perdido.passo} só tem texto. Mova uma peça.`);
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

  const medir = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setArea({ largura: layout.width, altura: layout.height });
  const fecharJanela = () => setJanela(null);
  const orientacao =
    aviso ??
    (escolhida
      ? peloTeclado
        ? DICA_DO_TECLADO[modo === "curvar" ? "curvar" : "mover"]
        : null
      : "Toque em uma peça para usar as ferramentas.");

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
            aoTocar={tocar}
            aoMover={mover}
            aoCurvar={curvarAte}
            aoDarABola={darABola}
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
              aoIrPara={(alvo) => trocarDePasso(() => edicao.irPara(alvo))}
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
              <Explicacao
                titulo="Quem recebe?"
                texto={
                  peloTeclado
                    ? "Tab escolhe um atleta. As setas movem a mira para lançar no espaço. Enter confirma."
                    : "Toque em um atleta, ou em um ponto da quadra para lançar no espaço."
                }
              />
            ) : noInicio ? (
              <>
                <Explicacao
                  titulo="Monte a posição inicial"
                  texto={aviso ?? "Arraste as peças. Toque em uma para dar a bola."}
                />
                <View>
                  <Interruptor
                    nome="Marcadores"
                    ligado={temMarcadores(desenho)}
                    aoTocar={() => edicao.mudar(alternarMarcadores)}
                  />
                  <Interruptor
                    nome="Nosso goleiro"
                    ligado={temGoleiro(desenho)}
                    aoTocar={() => edicao.mudar(alternarGoleiro)}
                  />
                </View>
              </>
            ) : (
              <>
                <Ferramentas
                  desativadas={!escolhida}
                  curvando={modo === "curvar"}
                  bloqueando={
                    escolhida !== null && desenho.passos[passo - 1]?.bloqueio === escolhida
                  }
                  aoDarABola={() => agir(null, "bola")}
                  aoCurvar={ligarCurva}
                  aoBloquear={bloquear}
                  botaoCurvar={botaoCurvar}
                  comFoco={peloTeclado && veioDaBola}
                />
                <CampoDeTexto
                  rotulo="O que acontece neste passo"
                  value={desenho.passos[passo - 1]?.texto ?? ""}
                  onChangeText={(texto) =>
                    edicao.mudar((atual) => escreverTexto(atual, passo, texto), "texto")
                  }
                  maxLength={200}
                />
                {orientacao !== null && (
                  <Texto aria-live="polite" tamanho={14} cor={cores.suave}>
                    {orientacao}
                  </Texto>
                )}
              </>
            )}
            {modo === "bola" ? (
              <Botao tipo="secundario" aoTocar={() => agir()} style={estilos.principal}>
                Cancelar
              </Botao>
            ) : (
              <Botao
                ref={principal}
                aoTocar={() => {
                  const recado = edicao.avancar();
                  agir(recado);
                  if (!recado) setMarcada(null);
                }}
                style={estilos.principal}
              >
                {total === 0 ? "Gravar o primeiro passo" : "Próximo passo"}
              </Botao>
            )}
          </Painel>
        </ScrollView>
      </Coluna>
      {janela === "passo" && (
        <OpcoesDoPasso
          passo={passo}
          aoCriarVariante={() => setJanela("variante")}
          aoApagar={() => {
            fecharJanela();
            agir();
            setMarcada(null);
            edicao.apagarPasso();
          }}
          aoFechar={fecharJanela}
        />
      )}
      {janela === "variante" && (
        <NovaVariante
          ate={edicao.passosParaVariante}
          existentes={tatica.variantes}
          aoCriar={(pedido) => {
            fecharJanela();
            agir();
            setMarcada(null);
            edicao.criarVariante(pedido);
          }}
          aoFechar={fecharJanela}
        />
      )}
      {janela === "variantes" && (
        <TrocaDeVariante
          variantes={tatica.variantes}
          aberta={variante.id}
          aoEscolher={(id) => {
            fecharJanela();
            trocarDePasso(() => edicao.trocarVariante(id));
          }}
          aoFechar={fecharJanela}
        />
      )}
      {saida.pedindo && (
        <SairSemSalvar
          perda={fraseDaSaida(original, arrematar(tatica), nova)}
          aoSalvar={() => void salvarESair()}
          aoFicar={saida.ficar}
          aoDescartar={saida.sair}
        />
      )}
      {janela === "naoSalvou" && <NaoSalvou aoFechar={fecharJanela} />}
    </View>
  );
}

const DICA_DO_TECLADO = {
  mover: "As setas movem a peça.",
  curvar: "As setas movem a curva. Enter confirma.",
};

function Explicacao({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View aria-live="polite">
      <Texto role="heading" aria-level={2} tamanho={18} peso={800}>
        {titulo}
      </Texto>
      <Texto cor={cores.suave} style={estilos.apoio}>
        {texto}
      </Texto>
    </View>
  );
}

/** Só o que vai para a gravação: abrir um passo em branco ou trocar a capa não é mudança. */
function gravavel(tatica: Tatica): string {
  return JSON.stringify(arrematar(tatica).variantes);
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
  apoio: { marginTop: 2 },
  principal: { marginTop: "auto" },
});
