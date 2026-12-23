import { Redirect } from "expo-router";
import { useState, useSyncExternalStore } from "react";
import type { Tatica } from "@/dominio/tatica/tatica";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { sortearId } from "@/infraestrutura/aparelho/registros";
import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";
import { NadaAbriu } from "./AvisoDeLeitura";
import { comecarTatica, primeiro, type Pedido } from "./comeco";
import { Recado } from "./TaticaPropria";
import { TelaDoEditor } from "./TelaDoEditor";
import { useTaticasGuardadas } from "./useTaticasGuardadas";

type Props = {
  pedido: Pedido;
  prontas: readonly Tatica[];
  aoConcluir: (id: string) => void;
};

const EM_EDICAO = { emEdicao: true };

/** A página exportada não conhece o endereço: a tática só nasce no aparelho da pessoa. */
export function EditorDeNova(props: Props) {
  const noAparelho = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  return noAparelho ? <Rascunho {...props} /> : null;
}

function Rascunho({ pedido, prontas, aoConcluir }: Props) {
  const [rascunho] = useState(() => comecarTatica(sortearId(), pedido, prontas));
  const { leitura, lugar, guardar, rascunhoDe, tentarDeNovo } = useTaticasGuardadas(EM_EDICAO);
  if (!rascunho) return <Redirect href="/criar" />;
  // Sem saber onde a pessoa está, a tática nova iria parar no lugar errado.
  if (EQUIPE_LIGADA && leitura === "lendo") return null;
  if (leitura === "faltou parte") {
    return (
      <Recado>
        <NadaAbriu motivo={leitura} aoTentar={tentarDeNovo} />
      </Recado>
    );
  }
  if (!podeEditar(lugar)) return <Redirect href="/" />;
  return (
    <TelaDoEditor
      tatica={rascunho}
      nova
      varianteInicial={primeiro(pedido.variante)}
      guarda={rascunhoDe(rascunho.id)}
      aoSalvar={guardar}
      aoConcluir={() => aoConcluir(rascunho.id)}
    />
  );
}
