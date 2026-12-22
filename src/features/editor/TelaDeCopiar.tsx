import type { Href } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { cores, raios } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { Formulario } from "./Formulario";

type Props = {
  prontas: readonly Tatica[];
  volta: { para: Href; nome: string };
  aoCopiar: (tatica: Tatica) => void;
};

export function TelaDeCopiar({ prontas, volta, aoCopiar }: Props) {
  return (
    <Formulario titulo="Copiar tática pronta" volta={volta}>
      <View style={estilos.cartao}>
        <Texto cor={cores.suave} style={estilos.explicacao}>
          A cópia é sua para mudar. A original continua igual.
        </Texto>
        {prontas.map((tatica) => (
          <Pressable
            key={tatica.id}
            role="button"
            onPress={() => aoCopiar(tatica)}
            style={estilos.linha}
          >
            <View style={estilos.miniatura}>
              <Miniatura desenho={tatica.variantes[0].desenho} {...tatica.capa} />
            </View>
            <View style={estilos.textos}>
              <Texto tamanho={16} peso={700}>
                {tatica.nome}
              </Texto>
              <Texto tamanho={14} cor={cores.suave}>
                {resumir(tatica)}
              </Texto>
            </View>
          </Pressable>
        ))}
      </View>
    </Formulario>
  );
}

function resumir({ tipo, variantes }: Tatica): string {
  const passos = variantes[0].desenho.passos.length;
  return `${tipo} · ${passos} ${passos === 1 ? "passo" : "passos"}`;
}

const estilos = StyleSheet.create({
  cartao: {
    backgroundColor: cores.cartao,
    borderRadius: raios.cartao,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  explicacao: { paddingBottom: 12 },
  linha: {
    minHeight: 84,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  miniatura: { width: 68, height: 64, borderRadius: 12, overflow: "hidden" },
  textos: { flex: 1 },
});
