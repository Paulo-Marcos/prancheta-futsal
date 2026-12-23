import type { Equipe } from "@/dominio/equipe/equipe";
import type { Falha } from "@/dominio/equipe/falhas";
import {
  planejarEnvios,
  type DoCelular,
  type Envio,
  type Marcados,
  type Onde,
} from "@/dominio/equipe/levar";
import { pode } from "@/dominio/equipe/papeis";
import { marcasNoAparelho } from "../aparelho/marcas";
import { sortearId } from "../aparelho/registros";
import { taticasNoAparelho } from "../aparelho/taticas";
import { treinosNoAparelho } from "../aparelho/treinos";
import { atualizarDeNovo } from "./atualizar";
import { lerCopia, separarTaticas, separarTreinos } from "./copia";
import { criarNaEquipe } from "./gravar";
import { anotarLevada, lerLevadas } from "./levadas";
import { lerMinhas } from "./minhas";
import { NaoSubiu } from "./recusa";

export type ParaLevar = {
  /** As que recebem o que é desta pessoa. */
  equipes: readonly Equipe[];
  /** Nula se nenhuma recebe. */
  equipe: Equipe | null;
  /** O que há dos dois lados, ou por que não deu para ver o da equipe. */
  lido: { onde: Onde } | { falha: Falha };
};

/** Se há no celular o que oferecer a uma equipe que acabou de nascer. */
export async function temOQueLevar(): Promise<boolean> {
  const { taticas, arquivadas, treinos } = await lerDoCelular();
  return treinos.length > 0 || taticas.some(({ id }) => !arquivadas.has(id));
}

/** Sem saber o que a equipe tem agora, levar poderia repetir ou desfazer o que ela fez. */
export async function lerParaLevar(equipeId: string | undefined): Promise<ParaLevar> {
  const equipes = ((await lerMinhas())?.equipes ?? []).filter(({ meuPapel }) =>
    pode(meuPapel, "editarConteudo"),
  );
  const equipe = equipes.find(({ id }) => id === equipeId) ?? equipes[0] ?? null;
  const lido = equipe ? await compararLugares(equipe.id) : { falha: "sem_permissao" as const };
  return { equipes, equipe, lido };
}

async function compararLugares(equipeId: string): Promise<{ onde: Onde } | { falha: Falha }> {
  const falha = await atualizarDeNovo(equipeId);
  if (falha !== null) return { falha };
  const [doCelular, copia, levadas] = await Promise.all([
    lerDoCelular(),
    lerCopia(equipeId),
    lerLevadas(equipeId),
  ]);
  const daEquipe = {
    taticas: separarTaticas(copia?.taticas ?? []).bons,
    treinos: separarTreinos(copia?.treinos ?? []).bons,
    ids: new Set([...(copia?.taticas ?? []), ...(copia?.treinos ?? [])].map(({ id }) => id)),
    levadas,
  };
  return { onde: { doCelular, daEquipe } };
}

async function lerDoCelular(): Promise<DoCelular> {
  const [{ taticas }, { arquivadas }, { bons }] = await Promise.all([
    taticasNoAparelho.ler(),
    marcasNoAparelho.ler(),
    treinosNoAparelho.ler(),
  ]);
  return { taticas, arquivadas, treinos: bons };
}

export type Levou = {
  /** Nesta tentativa, tudo o que era para ir. */
  eram: readonly Envio[];
  faltaram: readonly Envio[];
  /** Por que faltou. Nula quando foi tudo. */
  falha: NaoSubiu["motivo"] | null;
};

/**
 * Leva um por um, as táticas antes dos treinos. Tentar de novo relê a equipe e refaz o plano: o que já
 * chegou lá, mesmo sem resposta, é reconhecido pelo que diz, e não vai duas vezes.
 */
export async function levar(
  equipeId: string,
  marcados: Marcados,
  aoAndar: (feitos: number, total: number) => void,
): Promise<Levou | { falha: Falha }> {
  const lido = await compararLugares(equipeId);
  if ("falha" in lido) return lido;
  const envios = planejarEnvios(lido.onde, marcados, sortearId);
  const faltaram: Envio[] = [];
  let falha: Levou["falha"] = null;
  let parou = false;
  for (const [i, envio] of envios.entries()) {
    aoAndar(i, envios.length);
    if (parou || citaAlguma(envio, faltaram)) {
      faltaram.push(envio);
      continue;
    }
    try {
      await criarNaEquipe(equipeId, envio.registro);
    } catch (erro) {
      falha ??= erro instanceof NaoSubiu ? erro.motivo : "defeito";
      parou = !(erro instanceof NaoSubiu) || !SO_DESTE.includes(erro.motivo);
      faltaram.push(envio);
    }
  }
  const semIr = new Set(faltaram.map(({ de }) => de));
  for (const id of [...marcados.taticas, ...marcados.treinos, ...envios.map(({ de }) => de)]) {
    if (!semIr.has(id)) await anotarLevada(equipeId, id);
  }
  return { eram: envios, faltaram, falha };
}

/** O que impede um não impede os outros. */
const SO_DESTE: readonly NaoSubiu["motivo"][] = ["documento_invalido", "mudou_no_servidor"];

/** Um treino sem as táticas dele chegaria à equipe com buracos. */
function citaAlguma({ tipo, registro }: Envio, faltaram: readonly Envio[]): boolean {
  if (tipo === "tatica" || !("roteiro" in registro)) return false;
  const ids = new Set(faltaram.map((envio) => envio.registro.id));
  return registro.roteiro.some((item) => item.tipo === "tatica" && ids.has(item.tatica.id));
}
