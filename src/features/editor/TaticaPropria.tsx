import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Topo } from "@/compartilhado/controles/Topo";
import { cores } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { AvisoDeLeitura } from "./AvisoDeLeitura";
import { useTaticasGuardadas } from "./useTaticasGuardadas";

type Tipos = Pick<ReturnType<typeof useTaticasGuardadas>, "tipos" | "criarTipo">;

type Props = {
  id: string;
  children: (tatica: Tatica, tipos: Tipos) => ReactNode;
  /** Aparece quando não há tática da pessoa com este id. */
  senao: ReactNode;
};

/** Abre uma tática guardada pela pessoa, ou diz por que não abriu. */
export function TaticaPropria({ id, children, senao }: Props) {
  const { leitura, tipos, criarTipo, tentarDeNovo } = useTaticasGuardadas();
  if (leitura === "lendo") return <View style={estilos.tela} />;
  if (leitura !== "falhou") {
    const tatica = leitura.taticas.find((guardada) => guardada.id === id);
    if (tatica) return children(tatica, { tipos, criarTipo });
    if (!leitura.danificadas.includes(id)) return senao;
  }
  const soEsta = leitura === "falhou" ? leitura : { taticas: [], danificadas: [id], tipos: [] };
  return (
    <View style={estilos.tela}>
      <Coluna>
        <Topo titulo="Tática" />
        <View style={estilos.conteudo}>
          <AvisoDeLeitura leitura={soEsta} aoTentar={tentarDeNovo} />
        </View>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20 },
});
