import { StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";

/** O que esta tela diz, no alto do painel. */
export function Assunto({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View aria-live="polite">
      <Texto role="heading" aria-level={2} tamanho={22} peso={800} style={estilos.titulo}>
        {titulo}
      </Texto>
      <Texto cor={cores.suave} style={estilos.texto}>
        {texto}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  titulo: { letterSpacing: -0.3 },
  texto: { marginTop: 3 },
});
