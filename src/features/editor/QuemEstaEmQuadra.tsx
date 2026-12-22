import { StyleSheet, View } from "react-native";
import { Interruptor } from "@/compartilhado/controles/Interruptor";
import {
  alternarGoleiro,
  alternarMarcadores,
  temGoleiro,
  temMarcadores,
} from "@/dominio/jogada/formacoes";
import { parteDe, type Desenho } from "@/dominio/jogada/jogada";
import { comMaiuscula, nomeDosAdversarios } from "./nomes";

type Props = {
  desenho: Desenho;
  aoMudar: (como: (desenho: Desenho) => Desenho) => void;
  /** As duas chaves lado a lado, na altura de uma. */
  lado?: boolean;
};

export function QuemEstaEmQuadra({ desenho, aoMudar, lado = false }: Props) {
  const estilo = lado ? estilos.metade : undefined;
  return (
    <View style={lado && estilos.lado}>
      <View style={estilo}>
        <Interruptor
          nome={comMaiuscula(nomeDosAdversarios(parteDe(desenho)))}
          ligado={temMarcadores(desenho)}
          aoTocar={() => aoMudar(alternarMarcadores)}
          tamanho={lado ? 14 : undefined}
        />
      </View>
      <View style={estilo}>
        <Interruptor
          nome="Nosso goleiro"
          ligado={temGoleiro(desenho)}
          aoTocar={() => aoMudar(alternarGoleiro)}
          tamanho={lado ? 14 : undefined}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  lado: { flexDirection: "row", gap: 16 },
  metade: { flex: 1 },
});
