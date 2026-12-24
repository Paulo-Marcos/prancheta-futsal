import { ehTreinoDeVersaoFutura, lerTreino } from "@/dominio/treino/lerTreino";
import { arrematarTreino, type Treino } from "@/dominio/treino/treino";
import { acharUso, type Uso } from "@/dominio/treino/uso";
import { criarDeposito, RegistroIlegivel, type Registros } from "./registros";

export type TreinosGuardados = Registros<Treino>;

/** O que a tela precisa de quem guarda treinos. O banco entra no lugar do aparelho por aqui. */
export type RepositorioDeTreinos = {
  /** Falha quando não dá para ler nada, para ninguém confundir com "nenhum treino". */
  ler: () => Promise<TreinosGuardados>;
  /** Diz se guardou. Só falha quando falta espaço, para a tela poder dizer isso. */
  guardar: (treino: Treino) => Promise<boolean>;
};

export const PREFIXO_DOS_TREINOS = "prancheta:treino:";

export const treinosNoAparelho: RepositorioDeTreinos = criarDeposito({
  prefixo: PREFIXO_DOS_TREINOS,
  ler: lerTreino,
  ehDeVersaoFutura: ehTreinoDeVersaoFutura,
  limpar: arrematarTreino,
});

/** Se algum treino guardado agora usa a tática. Sem conseguir ler, não há como saber. */
export async function conferirUso(idDaTatica: string): Promise<Uso> {
  const guardados = await treinosNoAparelho.ler().catch(() => null);
  if (guardados === null) return "sem saber";
  const { bons, danificados, futuros } = guardados;
  return acharUso(idDaTatica, { lidos: bons, semAbrir: danificados.length + futuros.length });
}

/**
 * Muda o que está guardado agora, e não o que a tela leu antes: outra aba pode ter mudado o resto.
 * `lido` serve só se ele sumiu do aparelho. Falha como `guardar`, e também com
 * `RegistroIlegivel`.
 */
export async function mudarTreino(
  lido: Treino,
  mudar: (guardado: Treino) => Treino,
): Promise<boolean> {
  const guardados = await treinosNoAparelho.ler().catch(() => null);
  if (guardados === null) return false;
  const { bons, danificados, futuros } = guardados;
  // Um registro que este app não lê não é dele para sobrescrever.
  if ([...danificados, ...futuros].includes(lido.id)) throw new RegistroIlegivel();
  return treinosNoAparelho.guardar(mudar(bons.find(({ id }) => id === lido.id) ?? lido));
}
