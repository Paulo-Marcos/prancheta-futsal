import { router } from "expo-router";
import type { NaoSubiu } from "@/infraestrutura/equipe/recusa";
import type { useGravacao } from "../gravacao/useGravacao";
import { enderecarFim, JanelaDaRecusa } from "./JanelaDaRecusa";

type Props = { gravacao: ReturnType<typeof useGravacao>; falha: NaoSubiu };

/** No editor: o servidor não confirmou o que a pessoa mandou salvar. */
export function NaoFoiParaAEquipe({ gravacao, falha }: Props) {
  return (
    <JanelaDaRecusa
      falha={falha}
      aoTentar={gravacao.tentarDeNovo}
      aoContinuar={gravacao.ficar}
      aoTerminar={(fim) => {
        gravacao.liberar();
        router.dismissTo(enderecarFim(fim));
      }}
    />
  );
}
