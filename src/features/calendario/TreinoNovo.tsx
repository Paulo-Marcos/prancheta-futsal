import { useState } from "react";
import { Carregando } from "@/compartilhado/controles/Carregando";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Agora } from "@/dominio/treino/agenda";
import { ehDia } from "@/dominio/treino/dia";
import { criarTreino } from "@/dominio/treino/treino";
import { sortearId } from "@/infraestrutura/aparelho/registros";
import { treinosNoAparelho } from "@/infraestrutura/aparelho/treinos";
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
  const { leitura } = useTreinosGuardados();
  const [rascunho] = useState(() =>
    criarTreino({ id: sortearId(), dia: ehDia(dia) ? dia : agora.dia }),
  );
  return (
    <EditorDeTreino
      treino={rascunho}
      novo
      hoje={agora.dia}
      treinos={typeof leitura === "string" ? [] : leitura.bons}
      taticas={taticas}
      arquivadas={arquivadas}
      volta={VOLTA_AOS_TREINOS}
      aoSalvar={treinosNoAparelho.guardar}
      aoConcluir={() => aoConcluir(rascunho.id)}
    />
  );
}
