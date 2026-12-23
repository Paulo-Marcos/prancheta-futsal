import { useState } from "react";
import { View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Gaveta, LinhaDaGaveta, ParDeBotoes } from "@/compartilhado/controles/Gaveta";
import { limparLinha } from "@/dominio/tatica/textos";
import { MINUTOS } from "@/dominio/treino/roteiro";
import type { Item } from "@/dominio/treino/treino";
import { LIMITES_DO_TREINO } from "@/dominio/treino/limites";
import { Minutos } from "./Minutos";

type NovaProps = {
  aoColocar: (atividade: { nome: string; minutos: number }) => void;
  aoFechar: () => void;
};

export function NovaAtividade({ aoColocar, aoFechar }: NovaProps) {
  const [escrito, setEscrito] = useState("");
  const nome = limparLinha(escrito);
  const [minutos, setMinutos] = useState<number>(MINUTOS.inicial);
  const [conferido, setConferido] = useState(false);

  function colocar() {
    setConferido(true);
    if (nome) aoColocar({ nome, minutos });
  }

  return (
    <Gaveta titulo="Nova atividade" aoFechar={aoFechar}>
      <CampoDeTexto
        rotulo="Nome"
        value={escrito}
        onChangeText={setEscrito}
        maxLength={LIMITES_DO_TREINO.atividade}
        erro={conferido && !nome ? "Dê um nome à atividade." : null}
      />
      <Minutos minutos={minutos} aoMudar={setMinutos} />
      <ParDeBotoes
        cancelar={{ nome: "Cancelar", aoTocar: aoFechar }}
        confirmar={{ nome: "Colocar no roteiro", aoTocar: colocar }}
      />
    </Gaveta>
  );
}

type ItemProps = {
  item: Item;
  nome: string;
  /** A variante, ou o que ela é. */
  apoio: string;
  /** Posição no roteiro, contada do um. */
  posicao: number;
  total: number;
  aoMudarMinutos: (minutos: number) => void;
  /** Uma posição para cima ou para baixo. */
  aoMover: (passo: -1 | 1) => void;
  aoTirar: () => void;
  aoFechar: () => void;
};

/** Muda o que a folha cobre na hora: Subir e Descer podem ser tocados em seguida. */
export function OpcoesDoItem(props: ItemProps) {
  const { item, nome, apoio, posicao, total } = props;
  const { aoMudarMinutos, aoMover, aoTirar, aoFechar } = props;
  return (
    <Gaveta titulo={nome} apoio={`${apoio} · ${posicao}º de ${total}`} aoFechar={aoFechar}>
      <Minutos minutos={item.minutos} aoMudar={aoMudarMinutos} />
      <View>
        <LinhaDaGaveta
          icone="subir"
          nome="Subir"
          aoTocar={() => aoMover(-1)}
          desativada={posicao === 1}
        />
        <LinhaDaGaveta
          icone="descer"
          nome="Descer"
          aoTocar={() => aoMover(1)}
          desativada={posicao === total}
        />
        <LinhaDaGaveta
          icone="lixeira"
          nome="Tirar do roteiro"
          apoio={item.tipo === "tatica" ? "A tática continua guardada" : undefined}
          aoTocar={aoTirar}
          perigo
        />
      </View>
      <Botao aoTocar={aoFechar}>Pronto</Botao>
    </Gaveta>
  );
}
