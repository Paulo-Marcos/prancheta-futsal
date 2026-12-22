import AsyncStorage from "@react-native-async-storage/async-storage";
import { lerCodigoDoConvite } from "@/dominio/equipe/convite";
import { guardar, ler } from "../aparelho/memoria";
import { acharDaConta, PREFIXO_DA_CONTA } from "./daConta";

export const CHAVE_DA_SESSAO = `${PREFIXO_DA_CONTA}sessao`;
const CHAVE_DA_ESCOLHIDA = `${PREFIXO_DA_CONTA}escolhida`;
const CHAVE_DO_CONVITE = `${PREFIXO_DA_CONTA}convite`;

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

/** Tudo da conta, menos o convite que a pessoa ainda não respondeu: ele não é de conta nenhuma. */
export async function apagarMenosOConvite(): Promise<void> {
  const chaves = await acharDaConta();
  await AsyncStorage.multiRemove(chaves.filter((chave) => chave !== CHAVE_DO_CONVITE));
}

/** De quem é a sessão guardada, valendo ou não, sem falar com a rede. */
export async function lerDonoDaSessao(): Promise<string | null> {
  try {
    const { user } = JSON.parse((await ler(CHAVE_DA_SESSAO)) ?? "{}") as {
      user?: { id?: unknown };
    };
    return typeof user?.id === "string" ? user.id : null;
  } catch {
    return null;
  }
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
