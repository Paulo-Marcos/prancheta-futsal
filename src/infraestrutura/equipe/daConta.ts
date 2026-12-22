import AsyncStorage from "@react-native-async-storage/async-storage";
import { acharChaves } from "../aparelho/registros";
import { EQUIPE_LIGADA } from "./configuracao";

// Este arquivo vai na abertura do app: só o que ela precisa para limpar.

/** Tudo o que a conta põe no aparelho começa assim: sair é apagar o que tem este começo, e só. */
export const PREFIXO_DA_CONTA = "prancheta:equipe:";

export const acharDaConta = (): Promise<string[]> => acharChaves(PREFIXO_DA_CONTA);

/** Falha se o aparelho não apagar: a pessoa precisa saber que os dados dela continuam ali. */
export async function apagarDaConta(): Promise<void> {
  await AsyncStorage.multiRemove(await acharDaConta());
}

/**
 * Desligada a equipe, não há mais tela de onde sair: o que ela deixou no aparelho, a sessão inclusive,
 * some na próxima abertura. Se o aparelho não deixar, a seguinte tenta de novo.
 */
export function limparSeDesligada(): void {
  if (!EQUIPE_LIGADA) void apagarDaConta().catch(() => undefined);
}
