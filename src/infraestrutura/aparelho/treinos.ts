import { ehTreinoDeVersaoFutura, lerTreino } from "@/dominio/treino/lerTreino";
import type { Treino } from "@/dominio/treino/treino";
import { criarDeposito, type Registros } from "./registros";

export type TreinosGuardados = Registros<Treino>;

/** O que a tela precisa de quem guarda treinos. O banco entra no lugar do aparelho por aqui. */
export type RepositorioDeTreinos = {
  /** Falha quando não dá para ler nada, para ninguém confundir com "nenhum treino". */
  ler: () => Promise<TreinosGuardados>;
  /** Diz se guardou. */
  guardar: (treino: Treino) => Promise<boolean>;
};

export const treinosNoAparelho: RepositorioDeTreinos = criarDeposito(
  "prancheta:treino:",
  lerTreino,
  ehTreinoDeVersaoFutura,
);

/**
 * Muda o que está guardado agora, e não o que a tela leu antes: outra aba pode ter mudado o resto.
 * `lido` serve só se ele sumiu do aparelho. Diz se guardou.
 */
export async function mudarTreino(
  lido: Treino,
  mudar: (guardado: Treino) => Treino,
): Promise<boolean> {
  try {
    const { bons, danificados, futuros } = await treinosNoAparelho.ler();
    // Um registro que este app não lê não é dele para sobrescrever.
    if ([...danificados, ...futuros].includes(lido.id)) return false;
    return await treinosNoAparelho.guardar(mudar(bons.find(({ id }) => id === lido.id) ?? lido));
  } catch {
    return false;
  }
}
