import type { ComponentProps } from "react";
import { Text } from "react-native";
import { cores, fontes, type Peso } from "../tema/tema";

type Props = ComponentProps<typeof Text> & { tamanho?: number; peso?: Peso; cor?: string };

/** Texto na fonte do app. O peso escolhe o arquivo da fonte: não use `fontWeight`. */
export function Texto({ tamanho = 15, peso = 400, cor = cores.tinta, style, ...resto }: Props) {
  const lineHeight = tamanho * (tamanho >= 22 ? 1.15 : 1.4);
  return (
    <Text
      {...resto}
      style={[{ fontSize: tamanho, lineHeight, fontFamily: fontes[peso], color: cor }, style]}
    />
  );
}
