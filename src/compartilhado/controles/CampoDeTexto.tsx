import type { ComponentProps } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { alturas, cores, fontes } from "../tema/tema";
import { Texto } from "./Texto";
import { cortarTexto } from "@/dominio/tatica/textos";

type Props = Omit<ComponentProps<typeof TextInput>, "style" | "multiline"> & {
  rotulo: string;
  /** O que falta ou está errado, e como resolver. */
  erro?: string | null;
  /** Altura de um campo de várias linhas. */
  alto?: number;
};

export function CampoDeTexto({ rotulo, erro, alto, ref, onChangeText, ...resto }: Props) {
  const { maxLength = Infinity, value = "" } = resto;
  // O texto de antes deste limite pode já passar dele: mexer no meio não pode custar o fim. Só não cresce.
  const maximo = Math.max(maxLength, value.length);
  return (
    <View style={estilos.grupo}>
      <Texto tamanho={14} peso={700}>
        {rotulo}
      </Texto>
      <TextInput
        {...resto}
        // O navegador também: com o limite de sempre, colar por cima de um trecho só apagaria o trecho.
        maxLength={maxLength === Infinity ? undefined : maximo}
        // O navegador corta no meio de um emoji.
        onChangeText={(texto) => onChangeText?.(cortarTexto(texto, maximo))}
        ref={ref}
        aria-label={erro ? `${rotulo}. ${erro}` : rotulo}
        multiline={alto !== undefined}
        placeholderTextColor={cores.suave}
        style={[
          estilos.campo,
          alto !== undefined && [estilos.varias, { height: alto }],
          erro != null && estilos.comErro,
        ]}
      />
      {erro != null && (
        <Texto role="alert" tamanho={14} peso={600} cor={cores.erro}>
          {erro}
        </Texto>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 6 },
  campo: {
    height: alturas.campo,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
    fontFamily: fontes[400],
    fontSize: 16,
    color: cores.tinta,
  },
  varias: { paddingVertical: 12, lineHeight: 22.4, textAlignVertical: "top" },
  comErro: { borderColor: cores.erro, borderWidth: 2 },
});
