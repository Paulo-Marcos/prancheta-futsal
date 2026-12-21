import { Pressable, StyleSheet, View } from "react-native";
import { alturas, cores } from "../tema/tema";

type Props = {
  total: number;
  feitos: number;
  /** Com isto, cada barra leva ao seu passo. Sem, só mostra o andamento. */
  aoIrPara?: (passo: number) => void;
};

export function BarrasDePasso({ total, feitos, aoIrPara }: Props) {
  const passos = Array.from({ length: total }, (_, i) => i + 1);
  if (!aoIrPara) {
    return (
      <View accessible role="img" aria-label={`Passo ${feitos} de ${total}`} style={estilos.fila}>
        {passos.map((passo) => (
          <View key={passo} style={estilos.parte}>
            <Barra feita={passo <= feitos} />
          </View>
        ))}
      </View>
    );
  }
  return (
    <View style={[estilos.fila, estilos.comToque]}>
      {passos.map((passo) => (
        <Pressable
          key={passo}
          role="button"
          aria-label={`Ir para o passo ${passo}`}
          onPress={() => aoIrPara(passo)}
          style={[estilos.parte, estilos.alvo]}
        >
          <Barra feita={passo <= feitos} />
        </Pressable>
      ))}
    </View>
  );
}

function Barra({ feita }: { feita: boolean }) {
  return <View style={[estilos.barra, feita && estilos.feita]} />;
}

/** Espaço que a fila ocupa no desenho; o alvo passa dele para chegar a 44 px. */
const ALTURA_NA_TELA = 24;

const estilos = StyleSheet.create({
  fila: { flexDirection: "row", gap: 6 },
  comToque: { marginVertical: (ALTURA_NA_TELA - alturas.toque) / 2 },
  parte: { flex: 1 },
  alvo: { height: alturas.toque, justifyContent: "center" },
  barra: { height: 6, borderRadius: 3, backgroundColor: cores.apagado },
  feita: { backgroundColor: cores.azul },
});
