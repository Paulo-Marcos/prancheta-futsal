import type { Copia } from "./copia";

/**
 * O aparelho cheio não guarda a cópia: ela vale enquanto o app estiver aberto. Fica à parte porque quem
 * a esquece é a saída da conta, que vem noutro pacote.
 */
/** Pela mesma chave que teria no aparelho. */
export const semLugar = new Map<string, Copia>();

/** Tudo o que estava só na memória, na saída da conta. */
export const esquecerCopias = (): void => semLugar.clear();
