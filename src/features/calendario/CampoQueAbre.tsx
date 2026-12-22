import { Pressable, StyleSheet, View } from "react-native";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores } from "@/compartilhado/tema/tema";

type Props = {
  rotulo: string;
  valor: string;
  icone: NomeDeIcone;
  erro?: string | null;
  aoTocar: () => void;
};

/** Parece um campo, e abre uma folha para escolher em vez de digitar. */
export function CampoQueAbre({ rotulo, valor, icone, erro, aoTocar }: Props) {
  return (
    <View style={estilos.grupo}>
      <Texto tamanho={14} peso={700} numberOfLines={1}>
        {rotulo}
      </Texto>
      <Pressable
        role="button"
        aria-label={`${rotulo}: ${valor}. Trocar`}
        onPress={aoTocar}
        style={[estilos.campo, erro != null && estilos.comErro]}
      >
        <Texto tamanho={16} numberOfLines={1} style={estilos.valor}>
          {valor}
        </Texto>
        <Icone nome={icone} cor={cores.azul} tamanho={20} />
      </Pressable>
      {erro != null && (
        <Texto role="alert" tamanho={14} peso={600} cor={cores.erro}>
          {erro}
        </Texto>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { flex: 1, gap: 6 },
  campo: {
    height: alturas.campo,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
  },
  valor: { flex: 1 },
  comErro: { borderColor: cores.erro, borderWidth: 2 },
});
