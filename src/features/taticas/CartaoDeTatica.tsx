import { Link } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { cores, raios } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";

export function CartaoDeTatica({ tatica }: { tatica: Tatica }) {
  const { id, nome, tipo, sistema, capa, variantes } = tatica;
  const passos = variantes[0].desenho.passos.length;
  return (
    <Link href={`/tatica/${id}`} asChild>
      <Pressable style={estilos.cartao}>
        <View style={estilos.miniatura}>
          <Miniatura desenho={variantes[0].desenho} {...capa} />
        </View>
        <View style={estilos.texto}>
          <Texto tamanho={13} peso={600} cor={cores.suave}>
            {sistema ? `${tipo} · ${sistema}` : tipo}
          </Texto>
          <Texto role="heading" aria-level={2} tamanho={18} peso={700} style={estilos.nome}>
            {nome}
          </Texto>
          <Texto tamanho={14} cor={cores.suave}>
            {`${contar(variantes.length, "variante")} · ${contar(passos, "passo")}`}
          </Texto>
        </View>
      </Pressable>
    </Link>
  );
}

function contar(quantos: number, nome: string): string {
  return `${quantos} ${nome}${quantos === 1 ? "" : "s"}`;
}

const estilos = StyleSheet.create({
  cartao: {
    flexDirection: "row",
    gap: 14,
    padding: 10,
    backgroundColor: cores.cartao,
    borderRadius: raios.cartao,
    boxShadow: "0 1px 2px rgba(12,27,51,0.08)",
  },
  miniatura: { width: 116, height: 112, borderRadius: 12, overflow: "hidden" },
  texto: { flex: 1, gap: 3, paddingVertical: 4, paddingRight: 4 },
  nome: { lineHeight: 21.6 },
});
