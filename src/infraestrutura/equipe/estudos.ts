import AsyncStorage from "@react-native-async-storage/async-storage";
import { guardarOuFalhar, ler } from "../aparelho/memoria";
import { acharChaves } from "../aparelho/registros";
import { ESTUDOS } from "./daConta";
import type { DeQuem } from "./rascunhos";

/**
 * O "Já estudei" que ainda não subiu, uma chave por tática. Marcar não pede internet: repetir o mesmo
 * pedido dá no mesmo, e ele vai com a próxima leitura. É de quem marcou: se a entrada deixa de valer, ele
 * espera essa pessoa voltar.
 */
const prefixoDe = ({ equipeId, pessoaId }: DeQuem) => `${ESTUDOS}${equipeId}:${pessoaId}:`;
const SIM = "sim";
const NAO = "nao";

/** Diz se guardou, e falha quando falta espaço. */
export const deixarEstudoPendente = (
  deQuem: DeQuem,
  taticaId: string,
  marcado: boolean,
): Promise<boolean> => guardarOuFalhar(prefixoDe(deQuem) + taticaId, marcado ? SIM : NAO);

/** Tática e se está marcada. */
export async function lerEstudosPendentes(deQuem: DeQuem): Promise<Map<string, boolean>> {
  const chaves = await acharChaves(prefixoDe(deQuem));
  const guardados = await AsyncStorage.multiGet(chaves);
  return new Map(
    guardados.map(([chave, valor]) => [chave.slice(prefixoDe(deQuem).length), valor === SIM]),
  );
}

/** As chaves dos dela, em todas as equipes. */
export async function acharEstudosPendentes(pessoaId: string): Promise<string[]> {
  const chaves = await acharChaves(ESTUDOS);
  return chaves.filter((chave) => chave.slice(ESTUDOS.length).split(":")[1] === pessoaId);
}

/** Se a pessoa mudou de ideia enquanto este subia, o novo fica para a próxima. */
export async function esquecerEstudo(
  deQuem: DeQuem,
  taticaId: string,
  enviado: boolean,
): Promise<void> {
  const chave = prefixoDe(deQuem) + taticaId;
  if ((await ler(chave)) === (enviado ? SIM : NAO)) await AsyncStorage.removeItem(chave);
}

/** Os de quem deixou a equipe. */
export async function apagarEstudos(deQuem: DeQuem): Promise<void> {
  await AsyncStorage.multiRemove(await acharChaves(prefixoDe(deQuem)));
}
