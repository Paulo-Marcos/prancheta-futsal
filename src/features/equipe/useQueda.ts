import { useState } from "react";
import type { Falha } from "@/dominio/equipe/falhas";
import { encerrarSessao } from "@/infraestrutura/equipe/conta";

/**
 * O banco pode deixar de aceitar a sessão no meio do uso: relógio atrasado, ou conta excluída em outro
 * aparelho. Ela então sai deste, e a tela volta a oferecer o Google.
 */
export function useQueda(reler: () => Promise<unknown>) {
  const [caiu, setCaiu] = useState(false);

  async function relerDepois(falha: Falha | null = null): Promise<void> {
    const agora = falha === "entre_de_novo";
    if (agora) await encerrarSessao();
    setCaiu(agora);
    await reler();
  }
  return { caiu, relerDepois };
}
