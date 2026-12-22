import { Pressable, StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";

type Props = { abrindo: boolean; aoTocar: () => void };

/** O botão segue as regras do Google: fundo branco e o G nas cores dele. */
export function BotaoDoGoogle({ abrindo, aoTocar }: Props) {
  return (
    <Pressable
      role="button"
      onPress={aoTocar}
      style={({ pressed }) => [estilos.botao, pressed && estilos.pressionado]}
    >
      <Svg width={20} height={20} viewBox="0 0 18 18" aria-hidden>
        {PEDACOS.map(([cor, d]) => (
          <Path key={cor} fill={cor} d={d} />
        ))}
      </Svg>
      <Texto tamanho={16} peso={700}>
        {abrindo ? "Abrindo o Google…" : "Entrar com o Google"}
      </Texto>
    </Pressable>
  );
}

const PEDACOS = [
  [
    "#4285F4",
    "M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z",
  ],
  [
    "#34A853",
    "M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z",
  ],
  ["#FBBC05", "M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"],
  [
    "#EA4335",
    "M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z",
  ],
] as const;

const estilos = StyleSheet.create({
  botao: {
    minHeight: alturas.botao,
    borderRadius: raios.botao,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  pressionado: { opacity: 0.8 },
});
