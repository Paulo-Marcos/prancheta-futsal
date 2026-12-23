import type { Equipe } from "./equipe";

/**
 * Onde a pessoa está: numa das equipes dela ou só neste celular, que é a equipe nula. O lugar diz de
 * onde vêm as táticas e os treinos e para onde vai o que ela cria.
 */
export type Escolha = {
  /** O id da última equipe que ela abriu. */
  equipeId: string | null;
  /** Ela escolheu ver só o que é dela. */
  soNesteCelular: boolean;
};

/** Quem acabou de entrar numa equipe e ainda não escolheu nada vê a equipe. */
export function acharEquipeAtiva(
  equipes: readonly Equipe[],
  { equipeId, soNesteCelular }: Escolha,
): Equipe | null {
  if (soNesteCelular) return null;
  return equipes.find(({ id }) => id === equipeId) ?? equipes[0] ?? null;
}

/** As que a pessoa tinha e não tem mais. */
export function acharAsQueSairam(antes: readonly Equipe[], agora: readonly Equipe[]): Equipe[] {
  return antes.filter(({ id }) => !agora.some((esta) => esta.id === id));
}
