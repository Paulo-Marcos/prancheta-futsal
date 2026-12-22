import { StyleSheet, View } from "react-native";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";

type Props = { soma: number; duracao: number };

/** Quanto do treino o roteiro ocupa. Passar é permitido, mas a tela diz por quanto. */
export function SomaDoRoteiro({ soma, duracao }: Props) {
  const passou = soma - duracao;
  return (
    <Texto peso={700} cor={passou > 0 ? cores.erro : cores.suave} aria-live="polite">
      {passou > 0
        ? `${soma} de ${duracao} min · ${passou} a mais`
        : soma === duracao
          ? `${soma} min`
          : `${soma} de ${duracao} min`}
    </Texto>
  );
}

export function BarraDoRoteiro({ soma, duracao }: Props) {
  const parte = Math.min(soma / duracao, 1);
  return (
    <View aria-hidden style={estilos.trilho}>
      <View
        testID="barra-do-roteiro"
        style={[
          estilos.cheio,
          { width: `${parte * 100}%` },
          soma > duracao && { backgroundColor: cores.erro },
        ]}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  trilho: { height: 8, borderRadius: 4, backgroundColor: cores.apagado, overflow: "hidden" },
  cheio: { height: "100%", backgroundColor: cores.azul },
});
