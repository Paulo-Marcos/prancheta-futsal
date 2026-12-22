import { Link, router, usePreventRemove, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta, LinhaDaGaveta } from "@/compartilhado/controles/Gaveta";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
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
  /** O endereço de uma tática na variante certa. */
  enderecar: (achada: Achada) => Href;
  aoAbrirTatica: (achada: Achada) => void;
  aoEditar: (etapa: "dados" | "roteiro") => void;
  /** Diz se guardou. */
  aoGuardar: (treino: Treino) => Promise<boolean>;
  /** Diz se guardou. */
  aoCopiar: (dia: Dia) => Promise<boolean>;
};

export function TelaDoTreino(props: Props) {
  const { treino, hoje, treinos, taticas, enderecar } = props;
  const { aoAbrirTatica, aoEditar, aoGuardar, aoCopiar } = props;
  const [folha, setFolha] = useState<"opcoes" | "copia" | null>(null);
  const [falhou, setFalhou] = useState(false);
  const { roteiro, cancelado } = treino;
  const primeira = acharPrimeiraTatica(roteiro, taticas);
  const fechar = () => setFolha(null);
  // Como na tática: voltar, no navegador, fecha primeiro o que está por cima.
  usePreventRemove(folha !== null && router.canGoBack(), fechar);

  async function guardar(novo: Treino) {
    const guardou = await aoGuardar(novo);
    setFalhou(!guardou);
    if (guardou) fechar();
  }

  function abrirFolha(nova: typeof folha) {
    setFalhou(false);
    setFolha(nova);
  }

  return (
    <Quadro
      titulo={nomearDia(treino.dia)}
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
            {falhou && folha === null && <NaoGuardou />}
            <Botao aoTocar={() => abrirFolha("copia")}>Copiar para outro dia</Botao>
            <Botao tipo="secundario" aoTocar={() => void guardar(reativarTreino(treino))}>
              Reativar treino
            </Botao>
          </>
        ) : roteiro.length === 0 ? (
          <Botao aoTocar={() => aoEditar("roteiro")}>Montar o roteiro</Botao>
        ) : (
          primeira && <Botao aoTocar={() => aoAbrirTatica(primeira)}>Estudar antes do treino</Botao>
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
            texto="Junte as táticas do dia, e todos sabem o que estudar antes."
          />
        )}
        {roteiro.map((item) => {
          const descrito = descreverItem(item, taticas);
          return (
            <LinhaDoRoteiro
              key={item.id}
              item={descrito}
              para={descrito.achada && enderecar(descrito.achada)}
            />
          );
        })}
      </ScrollView>
      {folha === "opcoes" && (
        <Gaveta titulo={treino.foco} apoio={nomearDia(treino.dia)} aoFechar={fechar}>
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
                aoTocar={() => void guardar(cancelarTreino(treino))}
                perigo
              />
            )}
          </View>
          {falhou && <NaoGuardou />}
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

/** Na mesma faixa marinho do topo: o que é, para quê, quando e onde. */
function Resumo({ treino }: { treino: Treino }) {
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
          style={estilos.foco}
        >
          {foco}
        </Texto>
        {cancelado && <SeloDeCancelado />}
      </View>
      {objetivo && <Texto cor={cores.suaveNoMarinho}>{objetivo}</Texto>}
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

/** Tática que abre é um link. Atividade e tática que sumiu só se leem. */
function LinhaDoRoteiro({ item: descrito, para }: { item: ItemDescrito; para: Href | null }) {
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
    <Link href={para} asChild>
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
  minutos: { width: 54 },
  textos: { flex: 1 },
  nomeDoItem: { lineHeight: 20 },
  miniatura: { width: 48, height: 46, borderRadius: 10, overflow: "hidden" },
});
