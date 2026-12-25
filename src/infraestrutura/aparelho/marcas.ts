import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Marcas } from "@/dominio/tatica/lista";
import { guardarOuFalhar } from "./memoria";
import { acharChaves } from "./registros";

export const PREFIXO_DE_ARQUIVADA = "prancheta:arquivada:";

/**
 * Uma chave por marca, fora da tática: a chave existir é a marca. Assim a de exemplo também se marca,
 * o formato da tática não muda e marcar uma nunca regrava outra (ADR 0006).
 */
const PREFIXOS = { estudo: "prancheta:estudo:", arquivo: PREFIXO_DE_ARQUIVADA } as const;
export type Marca = keyof typeof PREFIXOS;
export const PREFIXOS_DAS_MARCAS = Object.values(PREFIXOS);

export const marcasNoAparelho = {
  /** Falha quando não dá para ler nada, para ninguém confundir com "nenhuma". */
  async ler(): Promise<Marcas> {
    const [estudadas, arquivadas] = await Promise.all([lerIds("estudo"), lerIds("arquivo")]);
    return { estudadas, arquivadas };
  },

  /** Diz se guardou. Só falha quando falta espaço, para a tela poder dizer isso. */
  async marcar(marca: Marca, idDaTatica: string, ligar: boolean): Promise<boolean> {
    const chave = PREFIXOS[marca] + idDaTatica;
    // O valor é a hora. Quem lê só olha se a chave existe.
    if (ligar) return guardarOuFalhar(chave, new Date().toISOString());
    try {
      await AsyncStorage.removeItem(chave);
      return true;
    } catch {
      return false;
    }
  },
};

/** Todas as que uma tática pode ter, para irem embora com ela. */
export const chavesDasMarcas = (idDaTatica: string): string[] =>
  Object.values(PREFIXOS).map((prefixo) => prefixo + idDaTatica);

async function lerIds(marca: Marca): Promise<ReadonlySet<string>> {
  const prefixo = PREFIXOS[marca];
  return new Set((await acharChaves(prefixo)).map((chave) => chave.slice(prefixo.length)));
}
