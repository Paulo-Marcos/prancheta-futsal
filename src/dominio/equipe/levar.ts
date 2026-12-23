import { LIMITES } from "../tatica/limites";
import type { Tatica } from "../tatica/tatica";
import { nomearDia } from "../treino/dia";
import type { Treino } from "../treino/treino";
import { ehIgual, prepararTatica, prepararTreino } from "./documento";

/** O que levar do celular para a equipe, e o que fazer com o que ela já tem. */

export type DoCelular = {
  taticas: readonly Tatica[];
  /** As que saíram da lista: só vão se um treino as cita. */
  arquivadas: ReadonlySet<string>;
  treinos: readonly Treino[];
};

export type DaEquipe = {
  taticas: readonly Tatica[];
  treinos: readonly Treino[];
  /** Os de todas, também das que este app não consegue ler: nenhum deles está livre. */
  ids: ReadonlySet<string>;
  /** O que já foi levado deste celular. Se não está mais lá, foi a equipe que apagou. */
  levadas: ReadonlySet<string>;
};

export type Levavel =
  | { tipo: "tatica"; id: string; nome: string; variantes: number; aviso: Aviso }
  | { tipo: "treino"; id: string; nome: string; leva: number; passou: boolean; aviso: Aviso };
type Aviso = "apagada" | "outra versão" | null;

/** Um envio. `de` é o id no celular, que muda quando a equipe já tem outra coisa com ele. */
export type Envio = {
  de: string;
  nome: string;
  /** A equipe não aceitaria, e quem resolve é a pessoa: o app não encolhe o nome por ela. */
  nomeComprido?: boolean;
  /** Os vídeos dela não vão: o banco ainda não os guarda. */
  ficamVideos?: boolean;
} & ({ tipo: "tatica"; registro: Tatica } | { tipo: "treino"; registro: Treino });

export type Onde = { doCelular: DoCelular; daEquipe: DaEquipe };

/** O que ainda não está na equipe, com o mesmo conteúdo ou não. Nada disso vai sem a pessoa marcar. */
export function listarOQueLevar({ doCelular, daEquipe }: Onde, hoje: string): Levavel[] {
  const mapa = acharGemeas(doCelular, daEquipe);
  const taticas = doCelular.taticas
    .filter(({ id }) => !mapa.has(id) && !doCelular.arquivadas.has(id))
    .map(({ id, nome, variantes }): Levavel => ({
      tipo: "tatica",
      id,
      nome,
      variantes: variantes.length,
      aviso: avisar(id, daEquipe),
    }));
  const treinos = [...doCelular.treinos]
    .sort((a, b) => ordenarDias(a.dia, b.dia, hoje))
    .filter((treino) => !acharTreinoIgual(treino, mapa, { doCelular, daEquipe }))
    .map((treino): Levavel => ({
      tipo: "treino",
      id: treino.id,
      nome: nomearDia(treino.dia, hoje),
      passou: treino.dia < hoje,
      leva: citadasQueVao(treino, { doCelular, daEquipe }, mapa).length,
      aviso: avisar(treino.id, daEquipe),
    }));
  return [...taticas, ...treinos];
}

export type Marcados = { taticas: ReadonlySet<string>; treinos: ReadonlySet<string> };

/**
 * Na ordem em que vão: as táticas antes dos treinos que as citam. Quem tenta de novo relê a equipe e
 * planeja outra vez: o que já chegou lá se reconhece pelo que diz, e não pelo id.
 */
export function planejarEnvios(onde: Onde, marcados: Marcados, sortearId: () => string): Envio[] {
  const { doCelular, daEquipe } = onde;
  const mapa = acharGemeas(doCelular, daEquipe);
  const treinos = doCelular.treinos.filter(({ id }) => marcados.treinos.has(id));
  const citadas = new Set(treinos.flatMap((treino) => citadasQueVao(treino, onde, mapa)));
  const envios: Envio[] = [];
  for (const tatica of doCelular.taticas) {
    if (mapa.has(tatica.id)) continue;
    if (!marcados.taticas.has(tatica.id) && !citadas.has(tatica.id)) continue;
    const id = acharIdLivre(tatica.id, daEquipe, sortearId);
    mapa.set(tatica.id, id);
    const registro = prepararTatica({ ...tatica, id });
    const nomeComprido = passaDoLimite(registro.nome);
    envios.push({
      tipo: "tatica",
      de: tatica.id,
      nome: tatica.nome,
      registro,
      ...(nomeComprido && { nomeComprido }),
      ...(tatica.videos?.length && { ficamVideos: true }),
    });
  }
  for (const treino of treinos) {
    if (acharTreinoIgual(treino, mapa, onde)) continue;
    const id = acharIdLivre(treino.id, daEquipe, sortearId);
    const registro = { ...ajustarCitacoes(prepararTreino(treino), mapa, doCelular), id };
    envios.push({ tipo: "treino", de: treino.id, nome: nomearDia(treino.dia), registro });
  }
  return envios;
}

/** O banco conta cada emoji como um; o tamanho do texto, como dois. */
const passaDoLimite = (nome: string): boolean => [...nome].length > LIMITES.nome;

/** De cada tática do celular que a equipe já tem igual, o id com que ela está lá. */
function acharGemeas({ taticas }: DoCelular, daEquipe: DaEquipe): Map<string, string> {
  const la = daEquipe.taticas.map((tatica) => ({ id: tatica.id, conteudo: soOConteudo(tatica) }));
  const mapa = new Map<string, string>();
  for (const tatica of taticas) {
    const conteudo = soOConteudo(tatica);
    const iguais = la.filter((esta) => ehIgual(esta.conteudo, conteudo));
    const gemea = iguais.find(({ id }) => id === tatica.id) ?? iguais[0];
    if (gemea) mapa.set(tatica.id, gemea.id);
  }
  return mapa;
}

/** De onde ela veio não muda o que ela diz. */
function soOConteudo(tatica: Tatica): object {
  return { ...prepararTatica(tatica), id: undefined, origem: undefined };
}

/** As táticas da pessoa que um treino leva junto. A que a equipe apagou só vai se marcada à parte. */
function citadasQueVao(treino: Treino, onde: Onde, mapa: ReadonlyMap<string, string>): string[] {
  const { doCelular, daEquipe } = onde;
  const citadas = new Set(
    treino.roteiro.flatMap((item) => (item.tipo === "tatica" ? [item.tatica.id] : [])),
  );
  return doCelular.taticas
    .map(({ id }) => id)
    .filter((id) => citadas.has(id) && !mapa.has(id) && avisar(id, daEquipe) !== "apagada");
}

function acharTreinoIgual(
  treino: Treino,
  mapa: ReadonlyMap<string, string>,
  { doCelular, daEquipe }: Onde,
): boolean {
  const semId = (este: Treino) => ({ ...prepararTreino(este), id: undefined });
  const levado = semId(ajustarCitacoes(treino, mapa, doCelular));
  return daEquipe.treinos.some((este) => ehIgual(semId(este), levado));
}

/**
 * Aponta para o id que cada tática tem na equipe. O roteiro guarda o nome da hora em que ela entrou: se a
 * pessoa encurtou depois um que a equipe não aceitava, vale o de agora.
 */
function ajustarCitacoes(
  treino: Treino,
  mapa: ReadonlyMap<string, string>,
  { taticas }: DoCelular,
): Treino {
  const nomear = ({ id, nome }: { id: string; nome: string }) =>
    (passaDoLimite(nome) && taticas.find((tatica) => tatica.id === id)?.nome) || nome;
  return {
    ...treino,
    roteiro: treino.roteiro.map((item) =>
      item.tipo === "tatica"
        ? {
            ...item,
            tatica: { id: mapa.get(item.tatica.id) ?? item.tatica.id, nome: nomear(item.tatica) },
          }
        : item,
    ),
  };
}

function avisar(id: string, { ids, levadas }: DaEquipe): Aviso {
  if (ids.has(id)) return "outra versão";
  return levadas.has(id) ? "apagada" : null;
}

/** Nunca por cima do que a equipe tem com o mesmo id. */
const acharIdLivre = (id: string, { ids }: DaEquipe, sortearId: () => string): string =>
  ids.has(id) ? sortearId() : id;

/** Os que ainda vêm, do mais perto ao mais longe; depois os que já foram, do último para trás. */
function ordenarDias(a: string, b: string, hoje: string): number {
  const vem = (dia: string) => dia >= hoje;
  if (vem(a) !== vem(b)) return vem(a) ? -1 : 1;
  return vem(a) ? a.localeCompare(b) : b.localeCompare(a);
}
