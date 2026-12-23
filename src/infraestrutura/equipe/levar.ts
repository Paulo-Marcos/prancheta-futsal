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
import type { DeQuem } from "./rascunhos";
import { NaoSubiu, type Motivo } from "./recusa";

export type ParaLevar = {
  /** As que recebem o que é desta pessoa. */
  equipes: readonly Equipe[];
  /** Nula se nenhuma recebe. */
  equipe: Equipe | null;
  /** Em nome de quem o que se levar vai. */
  pessoaId: string;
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
  const minhas = await lerMinhas();
  const equipes = (minhas?.equipes ?? []).filter(({ meuPapel }) =>
    pode(meuPapel, "editarConteudo"),
  );
  const equipe = equipes.find(({ id }) => id === equipeId) ?? equipes[0] ?? null;
  const pessoaId = minhas?.pessoaId ?? "";
  const lido = equipe
    ? await compararLugares({ equipeId: equipe.id, pessoaId })
    : { falha: "sem_permissao" as const };
  return { equipes, equipe, pessoaId, lido };
}

async function compararLugares(deQuem: DeQuem): Promise<{ onde: Onde } | { falha: Falha }> {
  const { equipeId } = deQuem;
  const falha = await atualizarDeNovo(equipeId);
  if (falha !== null) return { falha };
  const [doCelular, copia, levadas] = await Promise.all([
    lerDoCelular(),
    lerCopia(deQuem),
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

export type Faltou = Envio & {
  porQue:
    | Motivo
    /** Quem encurta é a pessoa. */
    | "nome_comprido"
    /** O treino leva uma que não foi: chegaria à equipe com buraco. */
    | "falta_tatica";
};
export type Levou = {
  /** Nesta tentativa, tudo o que era para ir. */
  eram: readonly Envio[];
  faltaram: readonly Faltou[];
};

/**
 * Leva um por um, as táticas antes dos treinos. Tentar de novo relê a equipe e refaz o plano: o que já
 * chegou lá, mesmo sem resposta, é reconhecido pelo que diz, e não vai duas vezes. O que a equipe não
 * aceita não segura os outros.
 */
export async function levar(
  deQuem: DeQuem,
  marcados: Marcados,
  aoAndar: (feitos: number, total: number) => void,
): Promise<Levou | { falha: Falha }> {
  const { equipeId } = deQuem;
  const lido = await compararLugares(deQuem);
  if ("falha" in lido) return lido;
  const envios = planejarEnvios(lido.onde, marcados, sortearId);
  const faltaram: Faltou[] = [];
  let parou: Motivo | null = null;
  for (const [i, envio] of envios.entries()) {
    aoAndar(i, envios.length);
    const impede = envio.nomeComprido
      ? "nome_comprido"
      : citaAlguma(envio, faltaram)
        ? "falta_tatica"
        : null;
    const porQue: Faltou["porQue"] | null = impede ?? parou ?? (await tentar(deQuem, envio));
    if (porQue === null) continue;
    faltaram.push({ ...envio, porQue });
    if (impede === null && PARA_TUDO.includes(porQue)) parou = porQue as Motivo;
  }
  const semIr = new Set(faltaram.map(({ de }) => de));
  for (const id of [...marcados.taticas, ...marcados.treinos, ...envios.map(({ de }) => de)]) {
    if (!semIr.has(id)) await anotarLevada(equipeId, id);
  }
  return { eram: envios, faltaram };
}

/** Nulo se foi. */
async function tentar(deQuem: DeQuem, { registro }: Envio): Promise<Motivo | null> {
  try {
    await criarNaEquipe(deQuem, registro);
    return null;
  } catch (erro) {
    return erro instanceof NaoSubiu ? erro.motivo : "defeito";
  }
}

/** Com estes, nenhum outro iria. Qualquer outra recusa é só daquele. */
const PARA_TUDO: readonly Faltou["porQue"][] = [
  "sem_internet",
  "sem_permissao",
  "entre_de_novo",
  "outra_conta",
];

/** Um treino sem as táticas dele chegaria à equipe com buracos. */
function citaAlguma({ tipo, registro }: Envio, faltaram: readonly Envio[]): boolean {
  if (tipo === "tatica" || !("roteiro" in registro)) return false;
  const ids = new Set(faltaram.map((envio) => envio.registro.id));
  return registro.roteiro.some((item) => item.tipo === "tatica" && ids.has(item.tatica.id));
}
