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

export const ALTURA_DA_BARRA = 6;
/** Na tela a fila só tem a altura da barra. O alvo sobe até a borda do painel e desce o resto. */
const ACIMA = 12;

const estilos = StyleSheet.create({
  fila: { flexDirection: "row", gap: 6 },
  comToque: { marginTop: -ACIMA, marginBottom: ACIMA + ALTURA_DA_BARRA - alturas.toque },
  parte: { flex: 1 },
  alvo: { height: alturas.toque, paddingTop: ACIMA },
  barra: { height: ALTURA_DA_BARRA, borderRadius: 3, backgroundColor: cores.apagado },
  feita: { backgroundColor: cores.azul },
});
