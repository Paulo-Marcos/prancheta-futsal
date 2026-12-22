import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { pararNaPonta } from "@/compartilhado/controles/pararNaPonta";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores, raios } from "@/compartilhado/tema/tema";
import { MINUTOS } from "@/dominio/treino/roteiro";

type Props = { minutos: number; aoMudar: (minutos: number) => void };

export function Minutos({ minutos, aoMudar }: Props) {
  const mudar = (passo: number) =>
    aoMudar(Math.min(Math.max(minutos + passo, MINUTOS.minimo), MINUTOS.maximo));
  return (
    <View role="group" aria-label="Minutos" style={estilos.caixa}>
      <Tecla
        sinal="menos"
        nome={`Menos ${MINUTOS.passo} minutos`}
        noLimite={minutos <= MINUTOS.minimo}
        aoTocar={() => mudar(-MINUTOS.passo)}
      />
      <Texto tamanho={22} peso={800} aria-live="polite">
        {`${minutos} min`}
      </Texto>
      <Tecla
        sinal="mais"
        nome={`Mais ${MINUTOS.passo} minutos`}
        noLimite={minutos >= MINUTOS.maximo}
        aoTocar={() => mudar(MINUTOS.passo)}
      />
    </View>
  );
}

type TeclaProps = { sinal: "mais" | "menos"; nome: string; noLimite: boolean; aoTocar: () => void };

function Tecla({ sinal, nome, noLimite, aoTocar }: TeclaProps) {
  return (
    <Pressable
      {...pararNaPonta(noLimite, aoTocar)}
      role="button"
      aria-label={nome}
      style={({ pressed }) => [estilos.tecla, pressed && !noLimite && estilos.pressionada]}
    >
      <Icone nome={sinal} cor={noLimite ? cores.contorno : cores.azul} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  caixa: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 4,
    borderRadius: raios.botao,
    borderWidth: 1.5,
    borderColor: cores.contorno,
  },
  tecla: {
    width: 56,
    height: 48,
    borderRadius: 10,
    backgroundColor: cores.azulClaro,
    alignItems: "center",
    justifyContent: "center",
  },
  pressionada: { opacity: 0.8 },
});
