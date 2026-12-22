import { useState } from "react";
import { encerrarSessao } from "@/infraestrutura/equipe/conta";
import { encerrarSemPerder } from "@/infraestrutura/equipe/lugar";
import type { Reler } from "./useEnvio";

/**
 * O banco pode deixar de aceitar a sessão no meio do uso: relógio atrasado, ou conta excluída em outro
 * aparelho. Ela então sai deste, e a tela volta a oferecer o Google.
 */
export function useQueda(reler: () => Promise<unknown>) {
  const [caiu, setCaiu] = useState(false);

  /** Para os pedidos que a tela faz por `dono`. */
  const relerDepoisDe =
    (dono: string): Reler =>
    async (falha) => {
      setCaiu(falha === "entre_de_novo" && (await encerrarSemPerder(() => encerrarSessao(dono))));
      await reler();
    };
  return { caiu, relerDepoisDe };
}
