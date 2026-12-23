import AsyncStorage from "@react-native-async-storage/async-storage";
import { ehIgual } from "@/dominio/equipe/documento";
import { lerTatica } from "@/dominio/tatica/lerTatica";
import type { Tatica } from "@/dominio/tatica/tatica";
import { lerTreino } from "@/dominio/treino/lerTreino";
import type { Treino } from "@/dominio/treino/treino";
import { guardarOuFalhar, ler } from "../aparelho/memoria";
import { acharChaves, sortearId } from "../aparelho/registros";
import { RASCUNHOS } from "./daConta";

/**
 * O que a pessoa mudou na equipe e o servidor ainda não confirmou. Fica no aparelho até lá, e só sai
 * por confirmação do servidor ou por escolha dela (ADR 0009).
 */

/**
 * Em que equipe, e em nome de quem. Duas pessoas da mesma equipe podem usar este aparelho: o que uma fez
 * não sobe como se fosse da outra, nem aparece para ela.
 */
export type DeQuem = { equipeId: string; pessoaId: string };
/** De que tática ou treino. */
export type Alvo = DeQuem & { tipo: "tatica" | "treino"; id: string };

type Comum = {
  /** A do servidor de onde a edição partiu. Nula se ela criou. */
  revisao: string | null;
  /** Ela mandou salvar. Se não, o app fechou no meio da edição. */
  pronto: boolean;
  /** A aba do navegador que o guardou por último. */
  aba?: string;
};
export type Rascunho = Comum &
  ({ tipo: "tatica"; registro: Tatica } | { tipo: "treino"; registro: Treino });

const prefixoDe = ({ equipeId, pessoaId }: DeQuem) => `${RASCUNHOS}${equipeId}:${pessoaId}:`;
export const chaveDoRascunho = (alvo: Alvo) => `${prefixoDe(alvo)}${alvo.tipo}:${alvo.id}`;

const ESTA_ABA = sortearId();

/** Diz se guardou, e falha quando falta espaço. */
export function guardarRascunho(deQuem: DeQuem, rascunho: Rascunho): Promise<boolean> {
  const { tipo, registro } = rascunho;
  return guardarOuFalhar(
    chaveDoRascunho({ ...deQuem, tipo, id: registro.id }),
    JSON.stringify({ ...rascunho, aba: ESTA_ABA }),
  );
}

export async function lerRascunho(alvo: Alvo): Promise<Rascunho | null> {
  return conferir(await ler(chaveDoRascunho(alvo)));
}

/** Os que este app não consegue ler ficam no aparelho, sem aparecer. */
export async function listarRascunhos(deQuem: DeQuem): Promise<Rascunho[]> {
  const chaves = await acharChaves(prefixoDe(deQuem));
  const guardados = await AsyncStorage.multiGet(chaves.sort());
  return guardados.flatMap(([, valor]) => conferir(valor) ?? []);
}

/** De todo mundo e de todas as equipes, inclusive os que não abrem. */
export async function acharRascunhos(): Promise<Alvo[]> {
  return (await acharChaves(RASCUNHOS)).sort().map((chave) => {
    const [equipeId = "", pessoaId = "", tipo, id = ""] = chave.slice(RASCUNHOS.length).split(":");
    return { equipeId, pessoaId, tipo: tipo === "treino" ? "treino" : "tatica", id };
  });
}

export const apagarRascunho = (alvo: Alvo): Promise<void> =>
  AsyncStorage.removeItem(chaveDoRascunho(alvo));

/** Se a pessoa voltou a mudar enquanto este subia, o novo fica. */
export async function apagarRascunhoSeFor(alvo: Alvo, enviado: Rascunho): Promise<void> {
  const guardado = lerSemConferir(await ler(chaveDoRascunho(alvo)));
  if (guardado && dizemOMesmo(guardado, enviado)) await apagarRascunho(alvo);
}

/**
 * A pessoa largou a edição desta aba. Se outra aba guardou a dela por cima, essa fica. `aberto` é o que
 * havia quando a edição começou.
 */
export async function descartarRascunho(alvo: Alvo, aberto: Rascunho | undefined): Promise<void> {
  const guardado = lerSemConferir(await ler(chaveDoRascunho(alvo)));
  if (guardado && !ehDeOutraAba(guardado, aberto)) await apagarRascunho(alvo);
}

/** Outra aba o guardou depois que a edição desta começou: aqui a pessoa não o viu. */
export const ehDeOutraAba = (guardado: Rascunho, aberto: Rascunho | undefined): boolean =>
  guardado.aba !== ESTA_ABA && !(aberto && dizemOMesmo(guardado, aberto));

const dizemOMesmo = (um: Rascunho, outro: Rascunho): boolean =>
  ehIgual({ ...um, aba: undefined }, { ...outro, aba: undefined });

function lerSemConferir(valor: string | null): Rascunho | null {
  try {
    return JSON.parse(valor ?? "null") as Rascunho | null;
  } catch {
    return null;
  }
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
