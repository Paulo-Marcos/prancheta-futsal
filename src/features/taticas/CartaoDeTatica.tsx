import { Link } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { cores, raios } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";

type Props = {
  tatica: Tatica;
  estudada: boolean;
};

export function CartaoDeTatica({ tatica, estudada }: Props) {
  const { id, nome, tipo, sistema, capa, variantes } = tatica;
  return (
    <Link href={`/tatica/${id}`} asChild>
      <Pressable style={estilos.cartao}>
        <View style={estilos.miniatura}>
          <Miniatura desenho={variantes[0].desenho} {...capa} />
        </View>
        <View style={estilos.texto}>
          <Texto role="heading" aria-level={2} tamanho={17} peso={700} style={estilos.nome}>
            {nome}
          </Texto>
          <Texto tamanho={14} cor={cores.suave}>
            {sistema ? `${tipo} · ${sistema}` : tipo}
          </Texto>
          {estudada && (
            <View style={estilos.estudada}>
              <Icone nome="certo" cor={cores.ok} tamanho={16} espessura={3} />
              <Texto tamanho={14} peso={700} cor={cores.ok} style={estilos.jaEstudei}>
                Já estudei
              </Texto>
            </View>
          )}
        </View>
      </Pressable>
    </Link>
  );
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
  miniatura: { width: 76, height: 73, borderRadius: 10, overflow: "hidden" },
  texto: { flex: 1, gap: 2 },
  nome: { lineHeight: 20.4 },
  estudada: { flexDirection: "row", alignItems: "center", gap: 4 },
  jaEstudei: { lineHeight: 18.2 },
});
