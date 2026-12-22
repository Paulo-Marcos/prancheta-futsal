import { StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import { LUGAR_DO_TEXTO } from "./TextoDoPasso";

type Props = { titulo: string; texto?: string };

/** Só existe a posição inicial: não há o que passar nem o que treinar. */
export function SemPassos({ titulo, texto }: Props) {
  return (
    <View style={estilos.fala}>
      <Texto role="heading" aria-level={2} tamanho={18} peso={800}>
        {titulo}
      </Texto>
      {texto !== undefined && (
        <Texto cor={cores.suave} style={estilos.texto}>
          {texto}
        </Texto>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  fala: { flex: 1, minHeight: LUGAR_DO_TEXTO },
  texto: { marginTop: 2 },
});
