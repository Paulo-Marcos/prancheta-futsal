import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Painel } from "@/compartilhado/controles/Painel";
import type { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import { useMedidaDaQuadra } from "@/compartilhado/quadra/MolduraDaQuadra";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { cores } from "@/compartilhado/tema/tema";
import type { Desenho, Posicao } from "@/dominio/jogada/jogada";

type Props = {
  topo: ReactNode;
  desenho: Desenho;
  voce: Posicao | null;
  /** O que a quadra mostra, para quem não vê o desenho. */
  rotulo: string;
  comSetas?: boolean;
  ouvir: ReturnType<typeof usePeloTeclado>["ouvir"];
  children: ReactNode;
};

/** A quadra parada, no fim do que foi desenhado, e o painel com o que decidir. */
export function TelaComQuadra(props: Props) {
  const { topo, desenho, voce, rotulo, comSetas, ouvir, children } = props;
  const margens = useSafeAreaInsets();
  const medida = useMedidaDaQuadra();
  const passo = desenho.passos.length;
  const tempo = useSharedValue(passo);
  return (
    <View style={estilos.tela} {...ouvir}>
      <Coluna style={{ backgroundColor: cores.cartao, paddingBottom: margens.bottom }}>
        {topo}
        <ScrollView contentContainerStyle={estilos.conteudo} bounces={false}>
          <Quadra
            medida={medida}
            desenho={desenho}
            passo={passo}
            tempo={tempo}
            voce={voce}
            rotulo={rotulo}
            comSetas={comSetas}
          />
          <Painel>{children}</Painel>
        </ScrollView>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1 },
});
