import { buscarPacote } from "@/compartilhado/lugar/pacote";
import { encerrarSessao } from "@/infraestrutura/equipe/conta";

/** O banco não aceita mais a sessão de `dono`. Diz se ela saiu; falso é que outra pessoa já entrou. */
export const cair = async (dono: string): Promise<boolean> =>
  (await buscarPacote()).encerrarSemPerder(() => encerrarSessao(dono));
