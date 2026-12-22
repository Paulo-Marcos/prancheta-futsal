import { Link } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores, raios } from "@/compartilhado/tema/tema";
import { dizerQuando, type Agora } from "@/dominio/treino/agenda";
import { nomearDiaDaSemana, numeroDoDia } from "@/dominio/treino/dia";
import { duracaoDe, type Treino } from "@/dominio/treino/treino";
import { SeloDeCancelado } from "./SeloDeCancelado";

export function CartaoDeTreino({ treino, agora }: { treino: Treino; agora: Agora }) {
  const { id, foco, dia, cancelado } = treino;
  return (
    <Link href={`/treinos/${id}`} asChild>
      <Pressable style={estilos.cartao}>
        <View aria-hidden style={estilos.data}>
          <Texto tamanho={22} peso={800} cor={cores.marinho} style={estilos.numero}>
            {numeroDoDia(dia)}
          </Texto>
          <Texto tamanho={13} peso={700} cor={cores.marinho} style={estilos.semana}>
            {nomearDiaDaSemana(dia).slice(0, 3)}
          </Texto>
        </View>
        <View style={estilos.textos}>
          <View style={estilos.linha}>
            <Texto tamanho={16} peso={700} numberOfLines={1} style={estilos.foco}>
              {foco}
            </Texto>
            {cancelado && <SeloDeCancelado />}
          </View>
          <Texto tamanho={14} cor={cores.suave} numberOfLines={1} style={estilos.apoio}>
            {`${dizerQuando(treino, agora)} · ${duracaoDe(treino)} min`}
          </Texto>
          <Texto tamanho={14} cor={cores.suave} numberOfLines={1} style={estilos.apoio}>
            {resumirRoteiro(treino)}
          </Texto>
        </View>
        <Icone nome="avanca" cor={cores.suave} tamanho={20} />
      </Pressable>
    </Link>
  );
}

/** As táticas do dia, cada uma uma vez. Sem nenhuma, o lugar. */
function resumirRoteiro({ roteiro, local }: Treino): string {
  const nomes = roteiro.flatMap((item) => (item.tipo === "tatica" ? [item.tatica.nome] : []));
  return [...new Set(nomes)].join(", ") || local;
}

const estilos = StyleSheet.create({
  cartao: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 8,
    paddingRight: 12,
    backgroundColor: cores.cartao,
    borderRadius: raios.cartao,
    boxShadow: "0 1px 2px rgba(12,27,51,0.08)",
  },
  data: {
    width: 48,
    height: 52,
    borderRadius: 12,
    backgroundColor: cores.azulClaro,
    alignItems: "center",
    justifyContent: "center",
  },
  numero: { lineHeight: 24 },
  semana: { lineHeight: 16 },
  textos: { flex: 1 },
  linha: { flexDirection: "row", alignItems: "center", gap: 8 },
  foco: { flexShrink: 1 },
  apoio: { lineHeight: 18 },
});
