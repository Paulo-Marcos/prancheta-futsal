import AsyncStorage from "@react-native-async-storage/async-storage";
import { lerCodigoDoConvite } from "@/dominio/equipe/convite";
import { guardar, ler } from "../aparelho/memoria";
import { acharChaves } from "../aparelho/registros";

/** Tudo o que a conta põe no aparelho começa assim: sair é apagar o que tem este começo, e só. */
const PREFIXO = "prancheta:equipe:";
export const CHAVE_DA_SESSAO = `${PREFIXO}sessao`;
const CHAVE_DA_ESCOLHIDA = `${PREFIXO}escolhida`;
const CHAVE_DO_CONVITE = `${PREFIXO}convite`;

/** A equipe que a pessoa estava vendo. */
export const lerEscolhida = (): Promise<string | null> => ler(CHAVE_DA_ESCOLHIDA);
export const guardarEscolhida = (id: string): Promise<boolean> => guardar(CHAVE_DA_ESCOLHIDA, id);

/** O código do convite aberto espera aqui a ida ao Google: nem o Google nem o endereço o levam. */
export const guardarConvite = (codigo: string): Promise<boolean> =>
  guardar(CHAVE_DO_CONVITE, codigo);
export const lerConviteGuardado = async (): Promise<string | null> =>
  lerCodigoDoConvite((await ler(CHAVE_DO_CONVITE)) ?? "");
/** Falhar aqui só deixa um código que o próprio banco recusa quando vencer. */
export const esquecerConvite = (): Promise<void> =>
  AsyncStorage.removeItem(CHAVE_DO_CONVITE).catch(() => undefined);

/** Falha se o aparelho não apagar: a pessoa precisa saber que os dados dela continuam ali. */
export async function apagarDaConta(): Promise<void> {
  await AsyncStorage.multiRemove(await acharChaves(PREFIXO));
}

/**
 * Onde o login guarda a sessão. O Google manda junto uma chave da conta dele, que o app não usa: ela
 * não fica no aparelho.
 */
export const guardaDaSessao = {
  getItem: (chave: string) => AsyncStorage.getItem(chave),
  setItem: (chave: string, valor: string) => AsyncStorage.setItem(chave, tirarDoGoogle(valor)),
  removeItem: (chave: string) => AsyncStorage.removeItem(chave),
};

function tirarDoGoogle(valor: string): string {
  return JSON.stringify(JSON.parse(valor), (campo, dado: unknown) =>
    campo === "provider_token" || campo === "provider_refresh_token" ? undefined : dado,
  );
}
