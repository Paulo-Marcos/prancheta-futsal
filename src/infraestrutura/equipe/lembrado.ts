import AsyncStorage from "@react-native-async-storage/async-storage";
import { guardar, ler } from "../aparelho/memoria";
import { acharDaConta, ESTUDOS, PREFIXO_DA_CONTA, RASCUNHOS } from "./daConta";

/**
 * O que o aparelho lembra de quem entrou e de onde a pessoa está. Fica à parte de `oQueFicaNoAparelho.ts`
 * porque o pacote das táticas da equipe também o usa, e o que dois pacotes usam pesa na primeira tela.
 */
export const CHAVE_DA_SESSAO = `${PREFIXO_DA_CONTA}sessao`;
export const CHAVE_DA_ESCOLHIDA = `${PREFIXO_DA_CONTA}escolhida`;
export const CHAVE_DO_CONVITE = `${PREFIXO_DA_CONTA}convite`;
/** De quem é o que espera por uma entrada nova, e de quais equipes. */
export const CHAVE_DE_QUEM_CAIU = `${PREFIXO_DA_CONTA}quem-caiu`;
/** Ela escolheu ver só o que é dela. */
export const CHAVE_DO_CELULAR = `${PREFIXO_DA_CONTA}no-celular`;
export const SIM = "sim";

/** A equipe que a pessoa estava vendo. */
export const lerEscolhida = (): Promise<string | null> => ler(CHAVE_DA_ESCOLHIDA);
export const guardarEscolhida = (id: string): Promise<boolean> => guardar(CHAVE_DA_ESCOLHIDA, id);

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
 * Tira o que é da conta quando a sessão já saiu sem passar por `encerrarSessao`: o login tira sozinho a que não se renova mais. A
 * entrada que outra aba começou guarda o começo dela junto da sessão, e continua.
 */
export async function apagarOQueSobrouDaSessao(): Promise<void> {
  const chaves = await acharDaConta();
  await AsyncStorage.multiRemove(
    chaves.filter((chave) => !espera(chave) && !chave.startsWith(CHAVE_DA_SESSAO)),
  );
}

/** Espera a pessoa entrar de novo: o convite que ela não respondeu e o que ela fez e a equipe não viu. */
export const espera = (chave: string) =>
  [CHAVE_DO_CONVITE, CHAVE_DE_QUEM_CAIU].includes(chave) ||
  [RASCUNHOS, ESTUDOS].some((comeco) => chave.startsWith(comeco));
