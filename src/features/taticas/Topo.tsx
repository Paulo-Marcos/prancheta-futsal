import { Link } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";

type Props = { titulo: string; apoio?: string; children?: ReactNode };

/** Faixa marinho com a volta para a lista. */
export function Topo({ titulo, apoio, children }: Props) {
  const margens = useSafeAreaInsets();
  return (
    <View role="banner" style={[estilos.topo, { paddingTop: margens.top }]}>
      <StatusBar style="light" />
      <View style={estilos.linha}>
        <Link href="/" dismissTo asChild>
          <Pressable aria-label="Voltar para Táticas" style={estilos.voltar}>
            <Icone nome="volta" cor={cores.cartao} />
          </Pressable>
        </Link>
        <View style={estilos.nome}>
          <Texto
            role="heading"
            aria-level={1}
            tamanho={18}
            peso={700}
            cor={cores.cartao}
            numberOfLines={1}
            style={estilos.titulo}
          >
            {titulo}
          </Texto>
          {apoio !== undefined && (
            <Texto
              tamanho={14}
              peso={500}
              cor={cores.suaveNoMarinho}
              numberOfLines={1}
              style={estilos.apoio}
            >
              {apoio}
            </Texto>
          )}
        </View>
      </View>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  topo: { backgroundColor: cores.marinho },
  linha: { height: 60, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8 },
  voltar: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: raios.botao,
    alignItems: "center",
    justifyContent: "center",
  },
  nome: { flex: 1 },
  titulo: { lineHeight: 21.6 },
  apoio: { lineHeight: 18.2 },
});
