import { Pressable, StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { cores } from "@/compartilhado/tema/tema";
import type { PapelDoConvite } from "@/dominio/equipe/convite";
import { NOME_DO_PAPEL } from "@/dominio/equipe/equipe";

const PAPEIS: readonly PapelDoConvite[] = ["atleta", "editor"];
const O_QUE_FAZ: Record<PapelDoConvite, string> = {
  atleta: "Vê, treina e marca o que estudou",
  editor: "Também cria táticas e marca treinos",
};

type Props = {
  rotulo: string;
  escolhido: PapelDoConvite;
  aoEscolher: (papel: PapelDoConvite) => void;
};

export function EscolhaDePapel({ rotulo, escolhido, aoEscolher }: Props) {
  const opcao = useOpcoesPorTeclado({ valores: PAPEIS, escolhido, aoEscolher });
  return (
    <View role="radiogroup" aria-label={rotulo} style={estilos.grupo}>
      {PAPEIS.map((papel, i) => {
        const marcado = papel === escolhido;
        return (
          <Pressable
            key={papel}
            {...opcao(i)}
            role="radio"
            aria-checked={marcado}
            aria-label={`${NOME_DO_PAPEL[papel]}. ${O_QUE_FAZ[papel]}`}
            style={[estilos.opcao, marcado && estilos.marcada]}
          >
            <View style={[estilos.bolinha, marcado && estilos.bolinhaMarcada]}>
              {marcado && <View style={estilos.miolo} />}
            </View>
            <View style={estilos.textos}>
              <Texto tamanho={16} peso={700}>
                {NOME_DO_PAPEL[papel]}
              </Texto>
              <Texto tamanho={14} cor={cores.suave} style={estilos.oQueFaz}>
                {O_QUE_FAZ[papel]}
              </Texto>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 10 },
  opcao: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
  },
  // A borda cresce para dentro: a opção não muda de tamanho ao ser marcada.
  marcada: { borderWidth: 2, borderColor: cores.azul, padding: 13.5 },
  bolinha: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    alignItems: "center",
    justifyContent: "center",
  },
  bolinhaMarcada: { borderWidth: 2, borderColor: cores.azul },
  miolo: { width: 12, height: 12, borderRadius: 6, backgroundColor: cores.azul },
  textos: { flex: 1 },
  oQueFaz: { marginTop: 2 },
});
