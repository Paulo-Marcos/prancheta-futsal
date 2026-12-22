import AsyncStorage from "@react-native-async-storage/async-storage";
import { lerTatica } from "@/dominio/tatica/lerTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { lerTreino } from "@/dominio/treino/lerTreino";
import type { Treino } from "@/dominio/treino/treino";
import { guardarOuFalhar, ler } from "../aparelho/memoria";
import { acharChaves } from "../aparelho/registros";
import { PREFIXO_DA_CONTA } from "./daConta";

/**
 * O que a pessoa mudou na equipe e o servidor ainda não confirmou. Fica no aparelho até lá, e só sai
 * por confirmação do servidor ou por escolha dela (ADR 0009).
 */
export const RASCUNHOS = `${PREFIXO_DA_CONTA}rascunho:`;

/** De que tática ou treino, em que equipe. */
export type Alvo = { equipeId: string; tipo: "tatica" | "treino"; id: string };

type Comum = {
  /** A do servidor de onde a edição partiu. Nula se ela criou. */
  revisao: string | null;
  /** Ela mandou salvar. Se não, o app fechou no meio da edição. */
  pronto: boolean;
};
export type Rascunho = Comum &
  ({ tipo: "tatica"; registro: Tatica } | { tipo: "treino"; registro: Treino });

const prefixoDaEquipe = (equipeId: string) => `${RASCUNHOS}${equipeId}:`;
const chaveDe = ({ equipeId, tipo, id }: Alvo) => `${prefixoDaEquipe(equipeId)}${tipo}:${id}`;

/** Diz se guardou, e falha quando falta espaço. */
export function guardarRascunho(equipeId: string, rascunho: Rascunho): Promise<boolean> {
  const { tipo, registro } = rascunho;
  return guardarOuFalhar(chaveDe({ equipeId, tipo, id: registro.id }), JSON.stringify(rascunho));
}

export async function lerRascunho(alvo: Alvo): Promise<Rascunho | null> {
  return conferir(await ler(chaveDe(alvo)));
}

/** Os que este app não consegue ler ficam no aparelho, sem aparecer. */
export async function listarRascunhos(equipeId: string): Promise<Rascunho[]> {
  const chaves = await acharChaves(prefixoDaEquipe(equipeId));
  const guardados = await AsyncStorage.multiGet(chaves.sort());
  return guardados.flatMap(([, valor]) => conferir(valor) ?? []);
}

export const apagarRascunho = (alvo: Alvo): Promise<void> => AsyncStorage.removeItem(chaveDe(alvo));

/** Todos os de uma equipe, inclusive os que não abrem. */
export async function apagarRascunhos(equipeId: string): Promise<void> {
  await AsyncStorage.multiRemove(await acharChaves(prefixoDaEquipe(equipeId)));
}

/** Os ids das equipes em que sobrou algum, mesmo que ele não abra ou que a pessoa já tenha saído dela. */
export async function acharEquipesComRascunho(): Promise<string[]> {
  const chaves = await acharChaves(RASCUNHOS);
  return [...new Set(chaves.map((chave) => chave.slice(RASCUNHOS.length).split(":")[0]!))];
}

/** Se a pessoa voltou a mudar enquanto este subia, o novo fica. */
export async function apagarRascunhoSeFor(alvo: Alvo, enviado: Rascunho): Promise<void> {
  if ((await ler(chaveDe(alvo))) === JSON.stringify(enviado)) await apagarRascunho(alvo);
}

function conferir(valor: string | null): Rascunho | null {
  try {
    const rascunho = JSON.parse(valor ?? "") as Rascunho;
    if (rascunho.tipo === "tatica") lerTatica(completarTatica(rascunho.registro));
    else lerTreino(completarTreino(rascunho.registro));
    return rascunho;
  } catch {
    return null;
  }
}

/** No meio da edição pode faltar o que a pessoa ainda vai escrever. Isso não estraga o rascunho. */
const completarTatica = (tatica: Tatica): Tatica => ({
  ...tatica,
  nome: tatica.nome.trim() || "?",
});
const completarTreino = (treino: Treino): Treino => ({
  ...treino,
  foco: treino.foco.trim() || "?",
  local: treino.local.trim() || "?",
  ...(treino.comeca === treino.termina && { comeca: "00:00", termina: "00:01" }),
});
