import AsyncStorage from "@react-native-async-storage/async-storage";
import { lerCodigoDoConvite } from "@/dominio/equipe/convite";
import { guardar, ler } from "../aparelho/memoria";
import { acharDaConta } from "./daConta";
import { CHAVE_DA_ESCOLHIDA, CHAVE_DA_SESSAO, CHAVE_DO_CONVITE, espera } from "./lembrado";

export {
  CHAVE_DA_SESSAO,
  CHAVE_DE_QUEM_SAI,
  guardarEscolhida,
  lerDonoDaSessao,
  lerEscolhida,
  lerQuemSai,
} from "./lembrado";

/** O código do convite aberto espera aqui a ida ao Google: nem o Google nem o endereço o levam. */
export const guardarConvite = (codigo: string): Promise<boolean> =>
  guardar(CHAVE_DO_CONVITE, codigo);
export const lerConviteGuardado = async (): Promise<string | null> =>
  lerCodigoDoConvite((await ler(CHAVE_DO_CONVITE)) ?? "");
/** Falhar aqui só deixa um código que o próprio banco recusa quando vencer. */
export const esquecerConvite = (): Promise<void> =>
  AsyncStorage.removeItem(CHAVE_DO_CONVITE).catch(() => undefined);

/**
 * Tudo da conta, menos o que espera a pessoa entrar de novo: o convite que ela ainda não respondeu e o que
 * ela mudou e a equipe não viu.
 */
export async function apagarDaSessao(): Promise<void> {
  const chaves = await acharDaConta();
  await AsyncStorage.multiRemove(chaves.filter((chave) => !espera(chave)));
}

/**
 * Onde o login guarda a sessão. O Google manda junto uma chave da conta dele, que o app não usa: ela
 * não fica no aparelho.
 */
export const guardaDaSessao = {
  getItem: (chave: string) => AsyncStorage.getItem(chave),
  setItem: (chave: string, valor: string) => AsyncStorage.setItem(chave, tirarDoGoogle(valor)),
  /** O próprio pacote tira a sessão que não se renova mais. A equipe que a pessoa via sai junto. */
  removeItem: (chave: string) =>
    AsyncStorage.multiRemove(chave === CHAVE_DA_SESSAO ? [chave, CHAVE_DA_ESCOLHIDA] : [chave]),
};

function tirarDoGoogle(valor: string): string {
  return JSON.stringify(JSON.parse(valor), (campo, dado: unknown) =>
    campo === "provider_token" || campo === "provider_refresh_token" ? undefined : dado,
  );
}
