import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Topo } from "@/compartilhado/controles/Topo";
import { cores } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { EstaNaoAbriu, NadaAbriu } from "./AvisoDeLeitura";
import { useTaticasGuardadas } from "./useTaticasGuardadas";

type Tipos = Pick<ReturnType<typeof useTaticasGuardadas>, "grupos" | "criarTipo">;

type Props = {
  id: string;
  children: (tatica: Tatica, tipos: Tipos) => ReactNode;
  /** Aparece quando não há tática da pessoa com este id. */
  senao: ReactNode;
};

/** Abre uma tática guardada pela pessoa, ou diz por que não abriu. */
export function TaticaPropria({ id, children, senao }: Props) {
  const { leitura, grupos, criarTipo, tentarDeNovo } = useTaticasGuardadas();
  if (leitura === "lendo")
    return (
      <Recado>
        <Carregando texto="Abrindo a tática…" />
      </Recado>
    );
  if (leitura === "falhou")
    return (
      <Recado>
        <NadaAbriu aoTentar={tentarDeNovo} />
      </Recado>
    );
  const tatica = leitura.taticas.find((guardada) => guardada.id === id);
  if (tatica) return children(tatica, { grupos, criarTipo });
  const futura = leitura.futuras.includes(id);
  if (!futura && !leitura.danificadas.includes(id)) return senao;
  return (
    <Recado>
      <EstaNaoAbriu futura={futura} />
    </Recado>
  );
}

function Recado({ children }: { children: ReactNode }) {
  return (
    <View style={estilos.tela}>
      <Coluna>
        <Topo titulo="Tática" />
        <View style={estilos.conteudo}>{children}</View>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20 },
});
