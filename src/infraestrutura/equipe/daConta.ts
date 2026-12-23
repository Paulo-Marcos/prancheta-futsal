import AsyncStorage from "@react-native-async-storage/async-storage";
import { acharChaves } from "../aparelho/registros";

/** Tudo o que a conta põe no aparelho começa assim: sair é apagar o que tem este começo, e só. */
export const PREFIXO_DA_CONTA = "prancheta:equipe:";

/** O que a pessoa mudou na equipe e o servidor ainda não confirmou. Ver `rascunhos.ts`. */
export const RASCUNHOS = `${PREFIXO_DA_CONTA}rascunho:`;

/** O "Já estudei" que ainda não subiu. Ver `estudos.ts`. */
export const ESTUDOS = `${PREFIXO_DA_CONTA}estudo:`;

export const acharDaConta = (): Promise<string[]> => acharChaves(PREFIXO_DA_CONTA);

/**
 * Falha se o aparelho não apagar: a pessoa precisa saber que os dados dela continuam ali. Do que ela
 * mudou e a equipe não viu, só vai embora o que ela soube que ia. O resto do que se desenhou passa para "Só
 * neste celular" na próxima leitura, e o "Já estudei" espera quem o marcou.
 */
export async function apagarDaConta(avisados: readonly string[] = []): Promise<void> {
  const chaves = await acharDaConta();
  await AsyncStorage.multiRemove(
    chaves.filter((chave) => !foiFeitoPorAlguem(chave) || avisados.includes(chave)),
  );
}

/** O que a equipe ainda não viu, desta pessoa ou de outra que usa o aparelho. */
export const foiFeitoPorAlguem = (chave: string): boolean =>
  [RASCUNHOS, ESTUDOS].some((comeco) => chave.startsWith(comeco));
