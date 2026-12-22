import AsyncStorage from "@react-native-async-storage/async-storage";
import { lerCodigoDoConvite } from "@/dominio/equipe/convite";
import { guardar, ler } from "../aparelho/memoria";
import { acharDaConta, PREFIXO_DA_CONTA } from "./daConta";
import { RASCUNHOS } from "./rascunhos";

export const CHAVE_DA_SESSAO = `${PREFIXO_DA_CONTA}sessao`;
export const CHAVE_DA_ESCOLHIDA = `${PREFIXO_DA_CONTA}escolhida`;
const CHAVE_DO_CONVITE = `${PREFIXO_DA_CONTA}convite`;
/** As equipes da pessoa, para a primeira tela não esperar a internet. */
export const CHAVE_DAS_EQUIPES = `${PREFIXO_DA_CONTA}minhas`;
/** De quem é o que espera por uma entrada nova, e de quais equipes. */
export const CHAVE_DE_QUEM_CAIU = `${PREFIXO_DA_CONTA}quem-caiu`;
/** Ela escolheu ver só o que é dela. */
export const CHAVE_DO_CELULAR = `${PREFIXO_DA_CONTA}no-celular`;
export const SIM = "sim";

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

/**
 * Tudo da conta, menos o que espera a pessoa entrar de novo: o convite que ela ainda não respondeu e o que
 * ela mudou e a equipe não viu.
 */
export async function apagarDaSessao(): Promise<void> {
  const chaves = await acharDaConta();
  await AsyncStorage.multiRemove(chaves.filter((chave) => !espera(chave)));
}

/**
 * O mesmo, quando a sessão já saiu sem passar por aqui: o login tira sozinho a que não se renova mais. A
 * entrada que outra aba começou guarda o começo dela junto da sessão, e continua.
 */
export async function apagarOQueSobrouDaSessao(): Promise<void> {
  const chaves = await acharDaConta();
  await AsyncStorage.multiRemove(
    chaves.filter((chave) => !espera(chave) && !chave.startsWith(CHAVE_DA_SESSAO)),
  );
}

const espera = (chave: string) =>
  [CHAVE_DO_CONVITE, CHAVE_DE_QUEM_CAIU].includes(chave) || chave.startsWith(RASCUNHOS);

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
