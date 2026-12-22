import { Pressable, StyleSheet } from "react-native";
import { cores } from "@/compartilhado/tema/tema";
import { Texto } from "@/compartilhado/controles/Texto";
import type { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";

type Props = {
  nome: string;
  apoio: string;
  aoTocar?: () => void;
  /** Presente quando ele é uma escolha entre outras, e não um botão. */
  opcao?: { marcada: boolean } & ReturnType<ReturnType<typeof useOpcoesPorTeclado>>;
};

/** Uma equipe da pessoa, ou só este celular. */
export function CartaoDeLugar({ nome, apoio, aoTocar, opcao }: Props) {
  const { marcada = false, ...porTeclado } = opcao ?? {};
  return (
    <Pressable
      onPress={aoTocar}
      {...porTeclado}
      role={opcao ? "radio" : "button"}
      {...(opcao && { "aria-checked": marcada })}
      aria-label={`${nome}. ${apoio}`}
      style={({ pressed }) => [
        estilos.cartao,
        marcada && estilos.marcada,
        pressed && !opcao && estilos.pressionada,
      ]}
    >
      <Texto tamanho={16} peso={700} numberOfLines={1}>
        {nome}
      </Texto>
      <Texto tamanho={14} cor={cores.suave}>
        {apoio}
      </Texto>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    minHeight: 60,
    paddingVertical: 7,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
  },
  marcada: { borderWidth: 2, borderColor: cores.azul, backgroundColor: cores.azulClaro },
  pressionada: { opacity: 0.6 },
});
