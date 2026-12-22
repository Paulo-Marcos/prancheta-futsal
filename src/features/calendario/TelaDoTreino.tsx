import { Link, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta, LinhaDaGaveta } from "@/compartilhado/controles/Gaveta";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { useVoltarFecha } from "@/compartilhado/gravacao/useVoltarFecha";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import { tentarGuardar } from "@/compartilhado/tentarGuardar";
import type { Tatica } from "@/dominio/tatica/tatica";
import { nomearDia, type Dia } from "@/dominio/treino/dia";
import { nomearHora } from "@/dominio/treino/hora";
import { acharPrimeiraTatica, somarMinutos, type Achada } from "@/dominio/treino/roteiro";
import {
  cancelarTreino,
  duracaoDe,
  reativarTreino,
  terminaNoDiaSeguinte,
  type Treino,
} from "@/dominio/treino/treino";
import { descreverItem, type ItemDescrito } from "./descreverItem";
import { CopiaParaOutroDia, NaoGuardou } from "./EscolhaDeDia";
import { Quadro } from "./Quadro";
import { SeloDeCancelado } from "./SeloDeCancelado";
import { SomaDoRoteiro } from "./SomaDoRoteiro";
import { VOLTA_AOS_TREINOS } from "./TreinoGuardado";

type Props = {
  treino: Treino;
  hoje: Dia;
  /** Todos os marcados, para a escolha do dia da cópia. */
  treinos: readonly Treino[];
  taticas: readonly Tatica[];
  /** Abriu agora, pelo toque que copiou outro treino. */
  recemCopiado?: boolean;
  /** O endereço de uma tática na variante certa. */
  enderecar: (achada: Achada) => Href;
  aoAbrirTatica: (achada: Achada) => void;
  aoEditar: (etapa: "dados" | "roteiro") => void;
  /** Aplica a mudança ao treino que está guardado agora. Diz se guardou. */
  aoMudar: (mudar: (guardado: Treino) => Treino) => Promise<boolean>;
  /** Diz se guardou. */
  aoCopiar: (dia: Dia) => Promise<boolean>;
};

export function TelaDoTreino(props: Props) {
  const { treino, hoje, treinos, taticas, recemCopiado = false, enderecar } = props;
  const { aoAbrirTatica, aoEditar, aoMudar, aoCopiar } = props;
  const [folha, setFolha] = useState<"opcoes" | "copia" | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const { roteiro, cancelado } = treino;
  const primeira = acharPrimeiraTatica(roteiro, taticas);
  // O botão que copia fica onde a tela da cópia põe os dela, e fechar uma folha descobre os do pé.
  const { marcarMudanca, ehEco } = useEcoDoToque(recemCopiado);
  useVoltarFecha(folha !== null, fechar);

  function fechar() {
    marcarMudanca();
    setFolha(null);
  }

  async function mudar(mudanca: (guardado: Treino) => Treino) {
    const recusa = await tentarGuardar(() => aoMudar(mudanca));
    setFalha(recusa);
    if (recusa === null) fechar();
  }

  /** O segundo toque de um toque duplo cairia num botão que a pessoa nem viu. */
  const semEco = (agir: () => void) => () => {
    if (!ehEco()) agir();
  };

  function abrirFolha(nova: typeof folha) {
    setFalha(null);
    setFolha(nova);
  }

  return (
    <Quadro
      titulo={nomearDia(treino.dia, hoje)}
      volta={VOLTA_AOS_TREINOS}
      acao={
        <Pressable
          role="button"
          aria-label="Opções do treino"
          onPress={() => abrirFolha("opcoes")}
          style={estilos.opcoes}
        >
          <Icone nome="pontos" cor={cores.cartao} />
        </Pressable>
      }
      rodape={
        cancelado ? (
          <>
            {folha === null && <NaoGuardou falha={falha} />}
            <Botao aoTocar={semEco(() => abrirFolha("copia"))}>Copiar para outro dia</Botao>
            <Botao tipo="secundario" aoTocar={semEco(() => void mudar(reativarTreino))}>
              Reativar treino
            </Botao>
          </>
        ) : roteiro.length === 0 ? (
          <Botao aoTocar={semEco(() => aoEditar("roteiro"))}>Montar o roteiro</Botao>
        ) : (
          primeira && (
            <Botao aoTocar={semEco(() => aoAbrirTatica(primeira))}>Estudar antes do treino</Botao>
          )
        )
      }
    >
      <Resumo treino={treino} />
      <View style={estilos.titulo}>
        <Texto role="heading" aria-level={2} tamanho={18} peso={800}>
          Roteiro
        </Texto>
        {roteiro.length > 0 && (
          <SomaDoRoteiro soma={somarMinutos(roteiro)} duracao={duracaoDe(treino)} />
        )}
      </View>
      <ScrollView testID="roteiro-do-treino" contentContainerStyle={estilos.lista}>
        {roteiro.length === 0 && (
          <Aviso
            icone="linhas"
            titulo="Roteiro vazio"
            texto="Junte as táticas que vão para a quadra."
          />
        )}
        {roteiro.map((item) => {
          const descrito = descreverItem(item, taticas);
          return (
            <LinhaDoRoteiro
              key={item.id}
              item={descrito}
              para={descrito.achada && enderecar(descrito.achada)}
              ehEco={ehEco}
            />
          );
        })}
      </ScrollView>
      {folha === "opcoes" && (
        <Gaveta titulo={treino.foco} apoio={nomearDia(treino.dia, hoje)} aoFechar={fechar}>
          <View>
            <LinhaDaGaveta
              icone="lapis"
              nome="Editar treino"
              aoTocar={() => {
                fechar();
                aoEditar("dados");
              }}
            />
            <LinhaDaGaveta
              icone="copiar"
              nome="Copiar para outro dia"
              apoio="O roteiro vai junto"
              aoTocar={() => abrirFolha("copia")}
            />
            {!cancelado && (
              <LinhaDaGaveta
                icone="fechar"
                nome="Cancelar treino"
                apoio="Ele continua no calendário como cancelado"
                aoTocar={() => void mudar(cancelarTreino)}
                perigo
              />
            )}
          </View>
          <NaoGuardou falha={falha} />
          <Botao tipo="secundario" aoTocar={fechar}>
            Fechar
          </Botao>
        </Gaveta>
      )}
      {folha === "copia" && (
        <CopiaParaOutroDia
          dia={treino.dia}
          hoje={hoje}
          treinos={treinos}
          aoCopiar={async (dia) => {
            const guardou = await aoCopiar(dia);
            if (guardou) fechar();
            return guardou;
          }}
          aoFechar={fechar}
        />
      )}
    </Quadro>
  );
}

/** Se duas linhas bastam em qualquer celular. */
const cabeEmDuas = (objetivo: string) => objetivo.length <= 60 && !objetivo.includes("\n");

/**
 * Na mesma faixa marinho do topo: o que é, para quê, quando e onde. O foco e o objetivo compridos
 * param em duas linhas, para o roteiro caber. Tocar no objetivo mostra os dois inteiros, e o leitor de
 * tela sempre os lê inteiros.
 */
function Resumo({ treino }: { treino: Treino }) {
  const [inteiro, setInteiro] = useState(false);
  const linhas = inteiro ? undefined : 2;
  const { foco, objetivo, comeca, termina, local, cancelado } = treino;
  const seguinte = terminaNoDiaSeguinte(treino) ? " do dia seguinte" : "";
  return (
    <View style={estilos.resumo}>
      <View style={estilos.nome}>
        <Texto
          role="heading"
          aria-level={2}
          tamanho={24}
          peso={800}
          cor={cores.cartao}
          numberOfLines={linhas}
          style={estilos.foco}
        >
          {foco}
        </Texto>
        {cancelado && <SeloDeCancelado />}
      </View>
      {objetivo && cabeEmDuas(objetivo) && <Texto cor={cores.suaveNoMarinho}>{objetivo}</Texto>}
      {objetivo && !cabeEmDuas(objetivo) && (
        <Pressable
          role="button"
          aria-label={`Objetivo: ${objetivo}`}
          aria-expanded={inteiro}
          onPress={() => setInteiro(!inteiro)}
          style={estilos.objetivo}
        >
          <Texto cor={cores.suaveNoMarinho} numberOfLines={linhas}>
            {objetivo}
          </Texto>
        </Pressable>
      )}
      <View style={estilos.detalhes}>
        <Detalhe
          icone="relogio"
          texto={`${nomearHora(comeca)} às ${nomearHora(termina)}${seguinte}`}
        />
        <Detalhe icone="lugar" texto={local} />
      </View>
    </View>
  );
}

function Detalhe({ icone, texto }: { icone: NomeDeIcone; texto: string }) {
  return (
    <View style={estilos.detalhe}>
      <Icone nome={icone} cor={cores.cartao} tamanho={20} />
      <Texto peso={600} cor={cores.cartao} style={estilos.textoDoDetalhe}>
        {texto}
      </Texto>
    </View>
  );
}

type LinhaProps = { item: ItemDescrito; para: Href | null; ehEco: () => boolean };

/** Tática que abre é um link. Atividade e tática que sumiu só se leem. */
function LinhaDoRoteiro({ item: descrito, para, ehEco }: LinhaProps) {
  const { item, nome, apoio, achada, indisponivel } = descrito;
  const conteudo = (
    <>
      <Texto peso={800} style={estilos.minutos}>{`${item.minutos} min`}</Texto>
      <View style={estilos.textos}>
        <Texto tamanho={16} peso={700} style={estilos.nomeDoItem}>
          {nome}
        </Texto>
        <Texto tamanho={14} cor={indisponivel ? cores.erro : cores.suave}>
          {achada ? `Tática · ${apoio}` : apoio}
        </Texto>
      </View>
      {achada && (
        <View style={estilos.miniatura}>
          <Miniatura desenho={achada.variante.desenho} {...achada.tatica.capa} />
        </View>
      )}
    </>
  );
  if (para === null) return <View style={estilos.item}>{conteudo}</View>;
  return (
    <Link href={para} onPress={(evento) => ehEco() && evento.preventDefault()} asChild>
      <Pressable style={estilos.item}>{conteudo}</Pressable>
    </Link>
  );
}

const estilos = StyleSheet.create({
  opcoes: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: raios.botao,
    alignItems: "center",
    justifyContent: "center",
  },
  resumo: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 6,
    backgroundColor: cores.marinho,
  },
  nome: { flexDirection: "row", alignItems: "center", gap: 10 },
  foco: { flexShrink: 1, letterSpacing: -0.4 },
  objetivo: { minHeight: alturas.toque, justifyContent: "center" },
  detalhes: { flexDirection: "row", flexWrap: "wrap", columnGap: 18, rowGap: 4, paddingTop: 2 },
  detalhe: { flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%" },
  textoDoDetalhe: { flexShrink: 1 },
  titulo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
  },
  lista: { paddingHorizontal: 20, paddingBottom: 8 },
  item: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  minutos: { minWidth: 62 },
  textos: { flex: 1 },
  nomeDoItem: { lineHeight: 20 },
  miniatura: { width: 48, height: 46, borderRadius: 10, overflow: "hidden" },
});
