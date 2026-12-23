import type { Equipe } from "@/dominio/equipe/equipe";
import type { Falha } from "@/dominio/equipe/falhas";
import type { Marcas } from "@/dominio/tatica/lista";
import { acharChaves } from "../aparelho/registros";
import { taticasNoAparelho, type Guardadas } from "../aparelho/taticas";
import { treinosNoAparelho, type TreinosGuardados } from "../aparelho/treinos";
import { atualizar, falhaDaUltima } from "./atualizar";
import { EQUIPE_LIGADA } from "./configuracao";
import { lerCopia, separarTaticas, separarTreinos, type Copia } from "./copia";
import { lerEstudosPendentes } from "./estudos";
import { conferirSaida, lerEquipeAtiva, mudarDeLugar } from "./lugar";
import { lerMinhas, type Saida } from "./minhas";
import { listarRascunhos, type Alvo, type DeQuem, type Rascunho } from "./rascunhos";
import { lerTaticasSoNoAparelho } from "./soNoAparelho";

/** O que a tela procura pelo endereço. */
export type Procurado = Pick<Alvo, "tipo" | "id">;

/** Onde a pessoa está, e o que a tela precisa dizer disso. */
export type Lugar = {
  equipes: readonly Equipe[];
  /** Nula em "Só neste celular". */
  equipe: Equipe | null;
  pessoaId: string;
  /** Quantas há só no celular, do que a tela mostra. */
  noCelular: number;
  /** Há no celular tática ou treino da pessoa, que ela pode levar para uma equipe. */
  haOQueLevar: boolean;
  /** Por que a última ida ao servidor não deu certo: o que se vê é a cópia. */
  falha: Falha | null;
  /** A equipe ainda não abriu neste aparelho, e não há cópia para mostrar. */
  semCopia: boolean;
  /** O que a pessoa mudou e a equipe ainda não vê. */
  rascunhos: readonly Rascunho[];
  /** A revisão de cada um, de onde uma edição parte. */
  revisoes: ReadonlyMap<string, string>;
  /** Quem estudou cada tática. O atleta só vê a si mesmo. */
  estudos: ReadonlyMap<string, ReadonlySet<string>>;
};

type ComLugar = {
  /** Nulo para quem não tem equipe: a tela é a de antes, sem nada a escolher. */
  lugar: Lugar | null;
  /** A equipe em que a pessoa estava saiu daqui sem ela pedir, e ela ainda não viu o aviso. */
  saida: Saida | null;
};
export type TaticasDoLugar = Guardadas & ComLugar & { marcas: Marcas };
export type TreinosDoLugar = TreinosGuardados & ComLugar;

/** Falha como o aparelho quando ele não deixa ler o que é da pessoa. */
export async function lerTaticasDoLugar(procurado?: Procurado): Promise<TaticasDoLugar> {
  const { lugar, copia, saida } = await acharOnde("tatica", procurado);
  if (!lugar?.equipe) {
    return { ...(await lerTaticasSoNoAparelho()), lugar, saida };
  }
  const linhas = copia?.taticas ?? [];
  const { bons, danificados, futuros } = separarTaticas(linhas);
  return {
    taticas: bons,
    danificadas: danificados,
    futuras: futuros,
    tipos: [],
    marcas: {
      estudadas: new Set(
        [...lugar.estudos].filter(([, quem]) => quem.has(lugar.pessoaId)).map(([id]) => id),
      ),
      arquivadas: new Set(linhas.filter(({ arquivada }) => arquivada).map(({ id }) => id)),
    },
    lugar,
    saida,
  };
}

/** As de um lugar, esteja a pessoa nele ou não. */
export async function lerTaticasDe(equipeId: string | null): Promise<Pick<Guardadas, "taticas">> {
  if (equipeId === null) return taticasNoAparelho.ler();
  const pessoaId = (await lerMinhas())?.pessoaId;
  const copia = pessoaId === undefined ? null : await lerCopia({ equipeId, pessoaId });
  return { taticas: separarTaticas(copia?.taticas ?? []).bons };
}

export async function lerTreinosDoLugar(procurado?: Procurado): Promise<TreinosDoLugar> {
  const { lugar, copia, saida } = await acharOnde("treino", procurado);
  const guardados = lugar?.equipe
    ? separarTreinos(copia?.treinos ?? [])
    : await treinosNoAparelho.ler();
  return { ...guardados, lugar, saida };
}

/** Busca no servidor a equipe em que a pessoa está. Diz se há o que reler. */
export async function atualizarOLugar(): Promise<boolean> {
  if (!EQUIPE_LIGADA) return false;
  const equipe = await lerEquipeAtiva();
  return equipe !== null && atualizar(equipe.id);
}

type Onde = ComLugar & { copia: Copia | null };

async function acharOnde(tipo: Alvo["tipo"], procurado?: Procurado): Promise<Onde> {
  if (!EQUIPE_LIGADA) return { lugar: null, copia: null, saida: null };
  const achada = await (procurado ? irAteOndeEsta(procurado) : lerEquipeAtiva());
  // Sem cópia não há o que mostrar: espera a primeira.
  const quem = (await lerMinhas())?.pessoaId;
  if (achada && quem && !(await lerCopia({ equipeId: achada.id, pessoaId: quem }))) {
    await atualizar(achada.id);
  }
  // A ida ao servidor pode ter mudado as equipes da pessoa.
  const saida = await conferirSaida();
  const [equipe, minhas] = await Promise.all([lerEquipeAtiva(), lerMinhas()]);
  if (!minhas || minhas.equipes.length === 0) {
    ultimaEquipe = null;
    return { lugar: null, copia: null, saida };
  }
  const { pessoaId } = minhas;
  const copia = equipe && (await lerCopia({ equipeId: equipe.id, pessoaId }));
  const linhas = (tipo === "tatica" ? copia?.taticas : copia?.treinos) ?? [];
  const [taticasNoCelular, treinosNoCelular] = await Promise.all([
    contarNoCelular("tatica"),
    contarNoCelular("treino"),
  ]);
  const lugar: Lugar = {
    equipes: minhas.equipes,
    equipe,
    pessoaId,
    noCelular: tipo === "tatica" ? taticasNoCelular : treinosNoCelular,
    haOQueLevar: taticasNoCelular + treinosNoCelular > 0,
    falha: equipe ? (falhaDaUltima(equipe.id) ?? null) : null,
    semCopia: equipe !== null && copia === null,
    rascunhos: equipe
      ? (await listarRascunhos({ equipeId: equipe.id, pessoaId })).filter(
          (este) => este.tipo === tipo,
        )
      : [],
    revisoes: new Map(linhas.map(({ id, revisao }) => [id, revisao])),
    estudos:
      equipe && copia ? await juntarEstudos({ equipeId: equipe.id, pessoaId }, copia) : new Map(),
  };
  ultimaEquipe = equipe;
  return { lugar, copia, saida };
}

/** Para a lista que abre de novo não mostrar, enquanto lê, o que é do outro lugar ou de outro papel. */
let ultimaEquipe: Equipe | null = null;
export const lerUltimaEquipe = () => ultimaEquipe;

const chaveNoCelular = (tipo: Alvo["tipo"], id = "") => `prancheta:${tipo}:${id}`;
const contarNoCelular = async (tipo: Alvo["tipo"]) =>
  (await acharChaves(chaveNoCelular(tipo))).length;

/**
 * O endereço não diz de que lugar é. Se o que ele pede não está onde a pessoa está, mas está em outro
 * lugar dela, é lá que abre, e ela passa a estar lá.
 */
async function irAteOndeEsta(procurado: Procurado): Promise<Equipe | null> {
  const ativa = await lerEquipeAtiva();
  const minhas = await lerMinhas();
  const estaEm = (equipe: Equipe | null) =>
    equipe && minhas
      ? estaNaEquipe(procurado, { equipeId: equipe.id, pessoaId: minhas.pessoaId })
      : estaNoCelular(procurado);
  if (await estaEm(ativa)) return ativa;
  const equipes = minhas?.equipes ?? [];
  const outras = equipes.filter(({ id }) => id !== ativa?.id);
  for (const outro of [...(ativa ? [null] : []), ...outras]) {
    if (!(await estaEm(outro))) continue;
    await mudarDeLugar(outro?.id ?? null);
    return outro;
  }
  // Em nenhuma cópia: pode ser de agora há pouco, ou de uma equipe que nunca abriu aqui.
  for (const equipe of [...(ativa ? [ativa] : []), ...outras]) {
    await atualizar(equipe.id);
    if (!(await estaEm(equipe))) continue;
    if (equipe !== ativa) await mudarDeLugar(equipe.id);
    return equipe;
  }
  return ativa;
}

async function estaNaEquipe({ tipo, id }: Procurado, deQuem: DeQuem): Promise<boolean> {
  const copia = await lerCopia(deQuem);
  const linhas = tipo === "tatica" ? copia?.taticas : copia?.treinos;
  if (linhas?.some((linha) => linha.id === id)) return true;
  return (await listarRascunhos(deQuem)).some(
    (rascunho) => rascunho.tipo === tipo && rascunho.registro.id === id,
  );
}

async function estaNoCelular({ tipo, id }: Procurado): Promise<boolean> {
  return (await acharChaves(chaveNoCelular(tipo))).includes(chaveNoCelular(tipo, id));
}

/** O que a pessoa marcou sem internet já vale para ela, e conta como o resto. */
async function juntarEstudos(deQuem: DeQuem, { estudos }: Copia) {
  const { pessoaId } = deQuem;
  const porTatica = new Map<string, Set<string>>();
  const quemEstudou = (taticaId: string) => {
    const quem = porTatica.get(taticaId) ?? new Set<string>();
    porTatica.set(taticaId, quem);
    return quem;
  };
  for (const estudo of estudos) quemEstudou(estudo.taticaId).add(estudo.pessoaId);
  for (const [taticaId, marcado] of await lerEstudosPendentes(deQuem)) {
    if (marcado) quemEstudou(taticaId).add(pessoaId);
    else quemEstudou(taticaId).delete(pessoaId);
  }
  return porTatica;
}
