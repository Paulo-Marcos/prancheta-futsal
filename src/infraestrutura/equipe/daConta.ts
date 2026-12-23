import AsyncStorage from "@react-native-async-storage/async-storage";
import { acharChaves } from "../aparelho/registros";

/** Tudo o que a conta põe no aparelho começa assim: sair é apagar o que tem este começo, e só. */
export const PREFIXO_DA_CONTA = "prancheta:equipe:";

/** O que a pessoa mudou na equipe e o servidor ainda não confirmou. Ver `rascunhos.ts`. */
export const RASCUNHOS = `${PREFIXO_DA_CONTA}rascunho:`;

export const acharDaConta = (): Promise<string[]> => acharChaves(PREFIXO_DA_CONTA);

/** Falha se o aparelho não apagar: a pessoa precisa saber que os dados dela continuam ali. */
export async function apagarDaConta(): Promise<void> {
  await AsyncStorage.multiRemove(await acharDaConta());
}
