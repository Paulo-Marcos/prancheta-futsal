import AsyncStorage from "@react-native-async-storage/async-storage";
import { EQUIPE_LIGADA } from "./configuracao";
import { acharDaConta, RASCUNHOS } from "./daConta";

/**
 * Desligada a equipe, não há mais tela de onde sair: o que ela deixou no aparelho, a sessão inclusive,
 * some na próxima abertura. O que a pessoa desenhou e a equipe não viu vai antes para o celular, com
 * `resgatar`. O que não couber, ou não puder ser resgatado agora, espera a abertura seguinte.
 */
export async function limparSeDesligada(resgatar: () => Promise<unknown>): Promise<void> {
  if (EQUIPE_LIGADA) return;
  try {
    const daConta = await acharDaConta();
    if (daConta.some(ehRascunho)) await resgatar().catch(() => undefined);
    await AsyncStorage.multiRemove(daConta.filter((chave) => !ehRascunho(chave)));
  } catch {
    // O aparelho não deixou: a abertura seguinte tenta de novo.
  }
}

const ehRascunho = (chave: string) => chave.startsWith(RASCUNHOS);
