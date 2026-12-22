import { StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";

/** O que fazer agora, no alto do painel. */
export function Explicacao({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <View aria-live="polite">
      <Texto role="heading" aria-level={2} tamanho={18} peso={800}>
        {titulo}
      </Texto>
      <Texto cor={cores.suave} style={estilos.apoio}>
        {texto}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({ apoio: { marginTop: 2 } });
