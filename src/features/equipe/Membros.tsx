import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores, raios } from "@/compartilhado/tema/tema";
import {
  acoesSobre,
  NOME_DO_PAPEL,
  ordenarMembros,
  PESSOAS_MAXIMAS,
  type Equipe,
  type Membro,
} from "@/dominio/equipe/equipe";
import { nomearPosicao } from "@/dominio/equipe/posicao";
import { Dica } from "./Dica";

type Props = {
  equipe: Equipe;
  eu: string;
  /** O que fazer na lista, para quem foi trazido até ela. */
  dica?: string;
  aoAbrir: (pessoaId: string) => void;
};

/** Quem está na equipe. Só abre a pessoa com quem dá para fazer alguma coisa. */
export function Membros({ equipe, eu, dica, aoAbrir }: Props) {
  const { meuPapel, membros } = equipe;
  return (
    <View role="region" aria-label="Quem está aqui" style={estilos.cartao}>
      <View style={estilos.topo}>
        <Texto role="heading" aria-level={2} tamanho={17} peso={700}>
          Quem está aqui
        </Texto>
        <Texto tamanho={14} peso={600} cor={cores.suave}>
          {`${membros.length} de ${PESSOAS_MAXIMAS}`}
        </Texto>
      </View>
      {dica !== undefined && (
        <View role="status" style={estilos.dica}>
          <Dica icone="gente">{dica}</Dica>
        </View>
      )}
      <ScrollView testID="lista-de-pessoas" contentContainerStyle={estilos.lista}>
        {ordenarMembros(membros).map((membro) => {
          const { pessoaId } = membro;
          const ehVoce = pessoaId === eu;
          const abre = acoesSobre(meuPapel, ehVoce).length > 0;
          return (
            <Pessoa
              key={pessoaId}
              membro={membro}
              ehVoce={ehVoce}
              aoTocar={abre ? () => aoAbrir(pessoaId) : undefined}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

type PropsDaPessoa = { membro: Membro; ehVoce: boolean; aoTocar?: () => void };

function Pessoa({ membro: { nome, papel, posicao }, ehVoce, aoTocar }: PropsDaPessoa) {
  const quem = ehVoce ? `${nome} (você)` : nome;
  const onde = posicao ? nomearPosicao(posicao) : "Sem posição";
  const corNoDisco = ehVoce ? cores.tinta : cores.cartao;
  const linha = (
    <>
      <View aria-hidden style={[estilos.disco, ehVoce && estilos.voce]}>
        {posicao ? (
          <Texto tamanho={16} peso={800} cor={corNoDisco}>
            {posicao}
          </Texto>
        ) : (
          <Icone nome="pessoa" cor={corNoDisco} tamanho={20} />
        )}
      </View>
      <View style={estilos.textos}>
        <Texto tamanho={16} peso={700} numberOfLines={1}>
          {quem}
        </Texto>
        <Texto tamanho={14} cor={cores.suave}>
          {onde}
        </Texto>
      </View>
      <Texto tamanho={14} peso={700} cor={papel === "atleta" ? cores.suave : cores.azul}>
        {NOME_DO_PAPEL[papel]}
      </Texto>
    </>
  );
  if (!aoTocar) return <View style={estilos.linha}>{linha}</View>;
  return (
    <Pressable
      role="button"
      aria-label={`${quem}, ${onde}, ${NOME_DO_PAPEL[papel]}`}
      onPress={aoTocar}
      style={({ pressed }) => [estilos.linha, pressed && estilos.pressionada]}
    >
      {linha}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderRadius: raios.cartao,
    backgroundColor: cores.cartao,
    overflow: "hidden",
  },
  topo: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  dica: { marginBottom: 12 },
  lista: { paddingBottom: 8 },
  linha: {
    minHeight: 57,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  pressionada: { opacity: 0.6 },
  disco: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: cores.marinho,
    alignItems: "center",
    justifyContent: "center",
  },
  voce: { backgroundColor: cores.voce },
  textos: { flex: 1 },
});
