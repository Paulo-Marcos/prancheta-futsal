import { guardar, ler } from "../aparelho/memoria";
import { foiFeitoPorAlguem, PREFIXO_DA_CONTA } from "./daConta";

/**
 * O que o aparelho lembra de quem entrou e de onde a pessoa está. Fica à parte de `oQueFicaNoAparelho.ts`
 * porque o pacote das táticas da equipe também o usa, e o que dois pacotes usam pesa na primeira tela.
 */
export const CHAVE_DA_SESSAO = `${PREFIXO_DA_CONTA}sessao`;
export const CHAVE_DA_ESCOLHIDA = `${PREFIXO_DA_CONTA}escolhida`;
export const CHAVE_DO_CONVITE = `${PREFIXO_DA_CONTA}convite`;
/** De quem é o que espera por uma entrada nova, e de quais equipes. */
export const CHAVE_DE_QUEM_CAIU = `${PREFIXO_DA_CONTA}quem-caiu`;
/**
 * De quem pediu para sair da conta. O login tira a sessão antes de o resto sair do aparelho, e avisar o
 * servidor leva segundos: sem isto, quem lesse no meio diria que a entrada dela deixou de valer.
 * No aparelho, só existe no lugar da sessão (`guardaDaSessao`): o app pode fechar no meio, e um pedido que
 * ficasse com a pessoa ainda dentro calaria a próxima recusa de verdade.
 */
export const CHAVE_DE_QUEM_SAI = `${PREFIXO_DA_CONTA}quem-sai`;
let saindo: string | null = null;
export const marcarQuemSai = (dono: string | null): void => void (saindo = dono);
export const quemEstaSaindo = (): string | null => saindo;
export const lerQuemSai = async (): Promise<string | null> =>
  saindo ?? ((await lerDonoDaSessao()) === null ? ler(CHAVE_DE_QUEM_SAI) : null);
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

/** Espera a pessoa entrar de novo: o convite que ela não respondeu e o que ela fez e a equipe não viu. */
export const espera = (chave: string) =>
  [CHAVE_DO_CONVITE, CHAVE_DE_QUEM_CAIU].includes(chave) || foiFeitoPorAlguem(chave);
