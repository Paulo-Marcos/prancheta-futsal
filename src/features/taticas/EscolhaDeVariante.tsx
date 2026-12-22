import { StyleSheet, View } from "react-native";
import { Chips } from "@/compartilhado/controles/Chips";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { Variante } from "@/dominio/jogada/jogada";
import type { Tatica } from "@/dominio/tatica/tatica";

type Props = { tatica: Tatica; variante: Variante; aoEscolher: (id: string) => void };

/** As variantes e quando usar a que está aberta. Sem nada a dizer, não ocupa lugar. */
export function EscolhaDeVariante({ tatica: { variantes }, variante, aoEscolher }: Props) {
  if (variantes.length === 1 && variante.quandoUsar === "") return null;
  return (
    <View style={estilos.variantes}>
      {variantes.length > 1 && (
        <Chips
          rotulo="Variante"
          opcoes={variantes.map(({ id, nome }) => ({ valor: id, nome }))}
          escolhida={variante.id}
          aoEscolher={aoEscolher}
          style={estilos.chips}
        />
      )}
      {variante.quandoUsar !== "" && <Texto cor={cores.suave}>{variante.quandoUsar}</Texto>}
    </View>
  );
}

const estilos = StyleSheet.create({
  variantes: { borderTopWidth: 1, borderTopColor: cores.linha, paddingTop: 14, gap: 10 },
  chips: { flexWrap: "wrap" },
});
