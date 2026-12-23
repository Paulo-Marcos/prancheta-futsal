import AsyncStorage from "@react-native-async-storage/async-storage";
import { ehIgual } from "@/dominio/equipe/documento";
import { ehDeVersaoFutura, lerTatica } from "@/dominio/tatica/lerTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { ehTreinoDeVersaoFutura, lerTreino } from "@/dominio/treino/lerTreino";
import type { Treino } from "@/dominio/treino/treino";
import { ler as lerDoAparelho } from "../aparelho/memoria";
import { acharChaves, type Registros } from "../aparelho/registros";
import { semLugar } from "./copiasSemLugar";
import { PREFIXO_DA_CONTA } from "./daConta";
import type { DeQuem } from "./rascunhos";

/**
 * A última leitura de cada equipe, para abrir na hora e sem internet. É uma chave só por equipe: ela
 * se troca inteira, e nunca é a única a ter o trabalho de alguém. Isso é papel do rascunho. É de quem
 * leu: o banco não mostra o mesmo a duas pessoas, e a leitura de uma aba pode acabar depois de outra
 * pessoa entrar.
 */
const prefixoDe = (equipeId: string) => `${PREFIXO_DA_CONTA}copia:${equipeId}:`;
const chaveDe = ({ equipeId, pessoaId }: DeQuem) => prefixoDe(equipeId) + pessoaId;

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

/** Nula se a equipe nunca abriu neste aparelho para esta pessoa. */
export async function lerCopia(deQuem: DeQuem): Promise<Copia | null> {
  const naMemoria = semLugar.get(chaveDe(deQuem));
  if (naMemoria) return naMemoria;
  const guardada = await lerDoAparelho(chaveDe(deQuem));
  if (guardada === null) return null;
  try {
    return JSON.parse(guardada) as Copia;
  } catch {
    return null;
  }
}

/** Diz se mudou algo. Falhar em guardar não é problema da pessoa: a equipe está no servidor. */
export async function guardarCopia(deQuem: DeQuem, copia: Copia): Promise<boolean> {
  const chave = chaveDe(deQuem);
  const antes = await lerCopia(deQuem);
  if (antes !== null && ehIgual(antes, copia)) return false;
  try {
    await AsyncStorage.setItem(chave, JSON.stringify(copia));
    semLugar.delete(chave);
  } catch {
    semLugar.set(chave, copia);
  }
  return true;
}

/** De todo mundo que a leu aqui, menos a de quem entrou agora. */
export async function apagarCopia(equipeId: string, menosDe?: string): Promise<void> {
  const fica = menosDe && chaveDe({ equipeId, pessoaId: menosDe });
  const sai = (chave: string) => chave.startsWith(prefixoDe(equipeId)) && chave !== fica;
  for (const chave of semLugar.keys()) if (sai(chave)) semLugar.delete(chave);
  await AsyncStorage.multiRemove((await acharChaves(prefixoDe(equipeId))).filter(sai));
}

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
