import { Redirect } from "expo-router";
import { useState } from "react";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Agora } from "@/dominio/treino/agenda";
import { ehDia } from "@/dominio/treino/dia";
import { criarTreino } from "@/dominio/treino/treino";
import { sortearId } from "@/infraestrutura/aparelho/registros";
import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";
import { NadaAbriu } from "./AvisoDeLeitura";
import { EditorDeTreino } from "./EditorDeTreino";
import { Quadro } from "./Quadro";
import { VOLTA_AOS_TREINOS } from "./TreinoGuardado";
import { useRelogio } from "./useRelogio";
import { useTreinosGuardados } from "./useTreinosGuardados";

type Props = {
  /** O dia que a pessoa tocou no calendário, como veio no endereço. */
  dia?: string;
  /** Nulas enquanto são lidas. */
  taticas: readonly Tatica[] | null;
  arquivadas?: ReadonlySet<string>;
  aoConcluir: (id: string) => void;
};

const EM_EDICAO = { emEdicao: true };

/** O rascunho só nasce no aparelho da pessoa: antes não há relógio para dizer que dia é hoje. */
export function TreinoNovo({ taticas, ...resto }: Props) {
  const agora = useRelogio();
  if (agora === null || taticas === null) {
    return (
      <Quadro titulo="Marcar treino" volta={VOLTA_AOS_TREINOS}>
        <Carregando texto="Abrindo…" />
      </Quadro>
    );
  }
  return <Rascunho {...resto} taticas={taticas} agora={agora} />;
}

type RascunhoProps = Props & { taticas: readonly Tatica[]; agora: Agora };

function Rascunho({ dia, taticas, arquivadas, agora, aoConcluir }: RascunhoProps) {
  const { leitura, lugar, guardar, rascunhoDe, tentarDeNovo } = useTreinosGuardados(EM_EDICAO);
  const [rascunho] = useState(() =>
    criarTreino({ id: sortearId(), dia: ehDia(dia) ? dia : agora.dia }),
  );
  // Sem saber onde a pessoa está, o treino novo iria parar no lugar errado.
  if (EQUIPE_LIGADA && leitura === "lendo") return null;
  if (leitura === "faltou parte") {
    return (
      <Quadro titulo="Marcar treino" volta={VOLTA_AOS_TREINOS}>
        <NadaAbriu motivo={leitura} aoTentar={tentarDeNovo} />
      </Quadro>
    );
  }
  if (!podeEditar(lugar)) return <Redirect href="/treinos" />;
  return (
    <EditorDeTreino
      treino={rascunho}
      novo
      hoje={agora.dia}
      treinos={typeof leitura === "string" ? [] : leitura.bons}
      taticas={taticas}
      arquivadas={arquivadas}
      volta={VOLTA_AOS_TREINOS}
      guarda={rascunhoDe(rascunho.id)}
      aoSalvar={guardar}
      aoConcluir={() => aoConcluir(rascunho.id)}
    />
  );
}
