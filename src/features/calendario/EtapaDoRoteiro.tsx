import { useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { pararNaPonta } from "@/compartilhado/controles/pararNaPonta";
import { Texto } from "@/compartilhado/controles/Texto";
import type { Volta } from "@/compartilhado/controles/Topo";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { limparLinha } from "@/dominio/tatica/textos";
import { LIMITES_DO_TREINO } from "@/dominio/treino/limites";
import {
  colocarAtividade,
  moverItem,
  somarMinutos,
  tirarItem,
  trocarMinutos,
} from "@/dominio/treino/roteiro";
import { duracaoDe, type Treino } from "@/dominio/treino/treino";
import type { Folha } from "./etapas";
import { descreverItem, type ItemDescrito } from "./descreverItem";
import { NovaAtividade, OpcoesDoItem } from "./FolhasDoRoteiro";
import { ListaQueArrasta } from "./ListaQueArrasta";
import { BotaoDoTopo, Quadro } from "./Quadro";
import { BarraDoRoteiro, SomaDoRoteiro } from "./SomaDoRoteiro";

type Props = {
  treino: Treino;
  taticas: readonly Tatica[];
  volta: Volta;
  folha: Folha;
  aoMudarFolha: (folha: Folha) => void;
  aoMudar: (treino: Treino) => void;
  aoEscolherTaticas: () => void;
  /** O servidor ainda não respondeu. */
  salvando: boolean;
  aoSalvar: () => void;
};

export function EtapaDoRoteiro(props: Props) {
  const { treino, taticas, volta, aoMudar, aoEscolherTaticas, salvando, aoSalvar } = props;
  const { folha, aoMudarFolha: setFolha } = props;
  const { roteiro } = treino;
  const cheio = roteiro.length >= LIMITES_DO_TREINO.itens;
  const [arrastando, setArrastando] = useState(false);
  const [movido, setMovido] = useState<string | null>(null);
  const fechar = () => setFolha(null);
  const mudar = (novo: Treino["roteiro"]) => aoMudar({ ...treino, roteiro: novo });

  const linhas = roteiro.map((item) => descreverItem(item, taticas));
  const aberto = typeof folha === "object" ? linhas.findIndex(({ id }) => id === folha?.item) : -1;
  const item = linhas[aberto];
  const conta = { soma: somarMinutos(roteiro), duracao: duracaoDe(treino) };

  function mover(id: string, para: number) {
    const novo = moverItem(roteiro, id, para);
    if (novo === roteiro) return;
    mudar(novo);
    setMovido(id);
  }

  return (
    <Quadro
      titulo={limparLinha(treino.foco)}
      volta={volta}
      acao={
        <BotaoDoTopo aoTocar={aoSalvar}>{salvando ? "Salvando…" : "Salvar treino"}</BotaoDoTopo>
      }
    >
      <View style={estilos.alto}>
        <View style={estilos.titulo}>
          <Texto role="heading" aria-level={2} tamanho={18} peso={800}>
            Roteiro
          </Texto>
          <SomaDoRoteiro {...conta} />
        </View>
        <BarraDoRoteiro {...conta} />
      </View>
      <ScrollView
        testID="lista-do-roteiro"
        scrollEnabled={!arrastando}
        style={estilos.rolagem}
        contentContainerStyle={estilos.lista}
      >
        <ListaQueArrasta
          linhas={linhas}
          aoMover={mover}
          aoTocar={(id) => setFolha({ item: id })}
          aoArrastar={setArrastando}
        >
          {(linha) => <Linha linha={linha} aoTocar={() => setFolha({ item: linha.id })} />}
        </ListaQueArrasta>
      </ScrollView>
      <View style={estilos.pe}>
        <View style={estilos.botoes}>
          <BotaoDeColocar nome="Tática" comFoco desativado={cheio} aoTocar={aoEscolherTaticas} />
          <BotaoDeColocar
            nome="Atividade"
            desativado={cheio}
            aoTocar={() => setFolha("atividade")}
          />
        </View>
        <Texto tamanho={14} cor={cores.suave} role="status">
          {cheio
            ? `São ${LIMITES_DO_TREINO.itens} itens, o limite do treino.`
            : orientar(linhas, movido)}
        </Texto>
      </View>
      {folha === "atividade" && (
        <NovaAtividade
          aoColocar={(atividade) => {
            mudar(colocarAtividade(roteiro, atividade));
            fechar();
          }}
          aoFechar={fechar}
        />
      )}
      {item && (
        <OpcoesDoItem
          item={item.item}
          nome={item.nome}
          apoio={item.apoio}
          posicao={aberto + 1}
          total={linhas.length}
          aoMudarMinutos={(minutos) => mudar(trocarMinutos(roteiro, item.id, minutos))}
          aoMover={(passo) => mover(item.id, aberto + passo)}
          aoTirar={() => {
            mudar(tirarItem(roteiro, item.id));
            fechar();
          }}
          aoFechar={fechar}
        />
      )}
    </Quadro>
  );
}

/** Ensina a mudar a ordem e, quando ela muda, diz como ficou. */
function orientar(linhas: readonly ItemDescrito[], movido: string | null): string {
  if (linhas.length === 0) return "Junte táticas e atividades na ordem do treino.";
  const lugar = linhas.findIndex(({ id }) => id === movido);
  if (lugar >= 0) {
    const { nome, apoio } = linhas[lugar]!;
    return `${nome}, ${apoio}: ${lugar + 1}º de ${linhas.length}.`;
  }
  return linhas.length === 1
    ? "Toque para mudar os minutos."
    : "Segure e arraste para mudar a ordem.";
}

function Linha({ linha, aoTocar }: { linha: ItemDescrito; aoTocar: () => void }) {
  const { nome, apoio, indisponivel, item } = linha;
  return (
    <Pressable
      role="button"
      aria-label={`${nome}, ${apoio}, ${item.minutos} minutos. Mudar`}
      onPress={aoTocar}
      style={estilos.linha}
    >
      <View style={estilos.nomes}>
        <Texto tamanho={16} peso={700} numberOfLines={1} style={estilos.nome}>
          {nome}
        </Texto>
        <Texto tamanho={14} cor={indisponivel ? cores.erro : cores.suave} numberOfLines={1}>
          {apoio}
        </Texto>
      </View>
      <Texto peso={800}>{`${item.minutos} min`}</Texto>
    </Pressable>
  );
}

type ColocarProps = {
  nome: string;
  comFoco?: boolean;
  desativado: boolean;
  aoTocar: () => void;
};

function BotaoDeColocar({ nome, comFoco = false, desativado, aoTocar }: ColocarProps) {
  const cor = desativado ? cores.contorno : cores.azul;
  const botao = useRef<ComponentRef<typeof View> | null>(null);
  useFocoAoAbrir(botao, comFoco);
  const { ref: marcar, ...toque } = pararNaPonta(desativado, aoTocar);
  return (
    <Pressable
      {...toque}
      ref={(este) => {
        botao.current = este;
        marcar(este);
      }}
      role="button"
      aria-label={`Colocar ${nome.toLowerCase()}`}
      style={estilos.colocar}
    >
      <Icone nome="mais" cor={cor} tamanho={20} espessura={2.4} />
      <Texto tamanho={16} peso={700} cor={cor}>
        {nome}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  alto: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 6, gap: 8 },
  titulo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  // Encolhe quando enche e não cresce: com poucos itens, os botões ficam logo abaixo do último.
  rolagem: { flexGrow: 0, flexShrink: 1 },
  lista: { paddingHorizontal: 20, paddingVertical: 6 },
  linha: {
    flex: 1,
    height: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingRight: 14,
    borderRadius: 16,
  },
  nomes: { flex: 1 },
  nome: { lineHeight: 20 },
  pe: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 14, gap: 8 },
  botoes: { flexDirection: "row", gap: 10 },
  colocar: {
    flex: 1,
    minHeight: alturas.botao,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: raios.botao,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: cores.contorno,
  },
});
