import AsyncStorage from "@react-native-async-storage/async-storage";
import { guardarOuFalhar, ler } from "../aparelho/memoria";
import { acharChaves } from "../aparelho/registros";
import { PREFIXO_DA_CONTA } from "./daConta";

/**
 * O "Já estudei" que ainda não subiu, uma chave por tática. Marcar não pede internet: repetir o mesmo
 * pedido dá no mesmo, e ele vai com a próxima leitura.
 */
export const prefixoDosEstudos = (equipeId: string) => `${PREFIXO_DA_CONTA}estudo:${equipeId}:`;
const SIM = "sim";
const NAO = "nao";

/** Diz se guardou, e falha quando falta espaço. */
export const deixarEstudoPendente = (
  equipeId: string,
  taticaId: string,
  marcado: boolean,
): Promise<boolean> => guardarOuFalhar(prefixoDosEstudos(equipeId) + taticaId, marcado ? SIM : NAO);

/** Tática e se está marcada. */
export async function lerEstudosPendentes(equipeId: string): Promise<Map<string, boolean>> {
  const chaves = await acharChaves(prefixoDosEstudos(equipeId));
  const guardados = await AsyncStorage.multiGet(chaves);
  return new Map(
    guardados.map(([chave, valor]) => [
      chave.slice(prefixoDosEstudos(equipeId).length),
      valor === SIM,
    ]),
  );
}

/** Se a pessoa mudou de ideia enquanto este subia, o novo fica para a próxima. */
export async function esquecerEstudo(
  equipeId: string,
  taticaId: string,
  enviado: boolean,
): Promise<void> {
  const chave = prefixoDosEstudos(equipeId) + taticaId;
  if ((await ler(chave)) === (enviado ? SIM : NAO)) await AsyncStorage.removeItem(chave);
}
