import { Redirect } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Topo } from "@/compartilhado/controles/Topo";
import { SemCopia } from "@/compartilhado/lugar/FaixaDoLugar";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { cores } from "@/compartilhado/tema/tema";
import { retomarTatica } from "@/dominio/equipe/documento";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { EstaNaoAbriu, NadaAbriu } from "./AvisoDeLeitura";
import { useTaticasGuardadas } from "./useTaticasGuardadas";

type Resto = Omit<ReturnType<typeof useTaticasGuardadas>, "leitura" | "tentarDeNovo"> & {
  /** O que a pessoa já tinha mudado nela, e a equipe ainda não viu. */
  rascunho?: Tatica;
  /** Só existe como rascunho. */
  nova: boolean;
};

type Props = {
  id: string;
  /** Não troca por baixo a que a pessoa está editando. */
  emEdicao?: boolean;
  children: (tatica: Tatica, resto: Resto) => ReactNode;
  /** Aparece quando não há tática da pessoa com este id. */
  senao: ReactNode;
};

/** Abre uma tática guardada pela pessoa, ou diz por que não abriu. */
export function TaticaPropria({ id, emEdicao, children, senao }: Props) {
  const { leitura, tentarDeNovo, ...resto } = useTaticasGuardadas({
    emEdicao,
    procurado: { tipo: "tatica", id },
  });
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
  const { lugar } = resto;
  if (emEdicao && !podeEditar(lugar)) return <Redirect href={`/tatica/${id}`} />;
  const guardada = leitura.taticas.find((esta) => esta.id === id);
  const rascunho = acharRascunho(lugar, id, guardada);
  const nova = guardada === undefined;
  // Ainda não há o que ver na equipe: volta para onde ela estava sendo feita.
  if (nova && rascunho && !emEdicao && podeEditar(lugar)) {
    return <Redirect href={`/tatica/${id}/editar`} />;
  }
  const tatica = guardada ?? (emEdicao ? rascunho : undefined);
  if (tatica) return children(tatica, { ...resto, rascunho, nova });
  const futura = leitura.futuras.includes(id);
  if (!futura && !leitura.danificadas.includes(id)) {
    if (!lugar?.falha) return senao;
    return (
      <Recado>
        <SemCopia lugar={lugar} aoTentar={tentarDeNovo} />
      </Recado>
    );
  }
  return (
    <Recado>
      <EstaNaoAbriu futura={futura} naEquipe={Boolean(lugar?.equipe)} />
    </Recado>
  );
}

function acharRascunho(lugar: Lugar | null, id: string, guardada: Tatica | undefined) {
  const rascunho = lugar?.rascunhos.find(({ registro }) => registro.id === id);
  return rascunho?.tipo === "tatica" ? retomarTatica(rascunho.registro, guardada) : undefined;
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
