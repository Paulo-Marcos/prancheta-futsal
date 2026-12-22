import AsyncStorage from "@react-native-async-storage/async-storage";
import { ehIgual } from "@/dominio/equipe/documento";
import { ehDeVersaoFutura, lerTatica } from "@/dominio/tatica/lerTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { ehTreinoDeVersaoFutura, lerTreino } from "@/dominio/treino/lerTreino";
import type { Treino } from "@/dominio/treino/treino";
import { ler as lerDoAparelho } from "../aparelho/memoria";
import type { Registros } from "../aparelho/registros";
import { PREFIXO_DA_CONTA } from "./daConta";

/**
 * A última leitura de cada equipe, para abrir na hora e sem internet. É uma chave só por equipe: ela
 * se troca inteira, e nunca é a única a ter o trabalho de alguém. Isso é papel do rascunho.
 */
const chave = (equipeId: string) => `${PREFIXO_DA_CONTA}copia:${equipeId}`;

/** O documento fica como o banco mandou: o que este app não sabe ler continua ali. */
export type Linha = {
  id: string;
  documento: unknown;
  revisao: string;
  mudouEm: string;
  /** Nulo quando a pessoa excluiu a conta. */
  mudouPor: string | null;
};
export type LinhaDeTatica = Linha & { arquivada: boolean };
export type Estudo = { taticaId: string; pessoaId: string };
export type Copia = {
  /** Da mais nova para a mais antiga. */
  taticas: LinhaDeTatica[];
  treinos: Linha[];
  /** Os que a pessoa pode ver: o atleta, só os dele. */
  estudos: Estudo[];
};

/** O aparelho cheio não guarda a cópia: ela vale enquanto o app estiver aberto. */
const semLugar = new Map<string, Copia>();

/** Nula se a equipe nunca abriu neste aparelho. */
export async function lerCopia(equipeId: string): Promise<Copia | null> {
  const naMemoria = semLugar.get(equipeId);
  if (naMemoria) return naMemoria;
  const guardada = await lerDoAparelho(chave(equipeId));
  if (guardada === null) return null;
  try {
    return JSON.parse(guardada) as Copia;
  } catch {
    return null;
  }
}

/** Diz se mudou algo. Falhar em guardar não é problema da pessoa: a equipe está no servidor. */
export async function guardarCopia(equipeId: string, copia: Copia): Promise<boolean> {
  const antes = await lerCopia(equipeId);
  if (antes !== null && ehIgual(antes, copia)) return false;
  try {
    await AsyncStorage.setItem(chave(equipeId), JSON.stringify(copia));
    semLugar.delete(equipeId);
  } catch {
    semLugar.set(equipeId, copia);
  }
  return true;
}

export async function apagarCopia(equipeId: string): Promise<void> {
  semLugar.delete(equipeId);
  await AsyncStorage.removeItem(chave(equipeId));
}

/** Tudo o que estava só na memória, na saída da conta. */
export const esquecerCopias = (): void => semLugar.clear();

export const separarTaticas = (linhas: readonly Linha[]): Registros<Tatica> =>
  separar(linhas, lerTatica, ehDeVersaoFutura);
export const separarTreinos = (linhas: readonly Linha[]): Registros<Treino> =>
  separar(linhas, lerTreino, ehTreinoDeVersaoFutura);

/** Uma que não abre não leva as outras junto, como no aparelho. */
function separar<T>(
  linhas: readonly Linha[],
  ler: (valor: unknown) => T,
  ehFuturo: (valor: unknown) => boolean,
): Registros<T> {
  const registros: Registros<T> = { bons: [], danificados: [], futuros: [] };
  for (const { id, documento } of linhas) {
    try {
      registros.bons.push(ler(documento));
    } catch {
      (ehFuturo(documento) ? registros.futuros : registros.danificados).push(id);
    }
  }
  return registros;
}
