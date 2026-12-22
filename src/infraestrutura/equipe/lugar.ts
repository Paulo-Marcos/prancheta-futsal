import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Equipe } from "@/dominio/equipe/equipe";
import { acharAsQueSairam, acharEquipeAtiva } from "@/dominio/equipe/lugar";
import { guardar, ler } from "../aparelho/memoria";
import { acharChaves } from "../aparelho/registros";
import { apagarCopia, esquecerCopias } from "./copia";
import {
  CHAVE_DAS_EQUIPES,
  CHAVE_DE_QUEM_CAIU,
  CHAVE_DO_CELULAR,
  SIM,
  apagarOQueSobrouDaSessao,
  guardarEscolhida,
  lerDonoDaSessao,
  lerEscolhida,
} from "./oQueFicaNoAparelho";
import { acharDaConta, PREFIXO_DA_CONTA } from "./daConta";
import { EQUIPE_LIGADA } from "./configuracao";
import { acharEquipesComRascunho, apagarRascunhos, RASCUNHOS } from "./rascunhos";
import { prefixoDosEstudos } from "./estudos";
import { chaveDasLevadas } from "./levadas";
import { listarPendentes, resgatarRascunhos } from "./resgate";

/**
 * Este arquivo guarda as equipes da pessoa e onde ela está, como o aparelho sabe: a primeira tela não
 * espera a internet nem o código que fala com o banco (ADR 0009).
 */
const CHAVE_DA_SAIDA = `${PREFIXO_DA_CONTA}saida`;

export type Minhas = { pessoaId: string; equipes: readonly Equipe[] };

/** Nula para quem não entrou. */
export const lerMinhas = () => lerGuardado<Minhas>(CHAVE_DAS_EQUIPES);

async function lerGuardado<T>(chave: string): Promise<T | null> {
  try {
    return JSON.parse((await ler(chave)) ?? "null") as T | null;
  } catch {
    return null;
  }
}

/** Nula quando ela está em "Só neste celular". */
export async function lerEquipeAtiva(): Promise<Equipe | null> {
  const [minhas, equipeId, noCelular] = await Promise.all([
    lerMinhas(),
    lerEscolhida(),
    ler(CHAVE_DO_CELULAR),
  ]);
  return acharEquipeAtiva(minhas?.equipes ?? [], { equipeId, soNesteCelular: noCelular === SIM });
}

/** Sem conseguir guardar, a pessoa escolhe de novo na próxima vez. */
export async function mudarDeLugar(equipeId: string | null): Promise<void> {
  if (equipeId === null) {
    await guardar(CHAVE_DO_CELULAR, SIM);
    return;
  }
  await guardarEscolhida(equipeId);
  await AsyncStorage.removeItem(CHAVE_DO_CELULAR).catch(() => undefined);
}

/**
 * Guarda as equipes que o servidor acabou de dizer. De uma em que a pessoa não está mais, tudo sai do
 * aparelho, menos o que ela desenhou e a equipe não chegou a ver: isso vai para "Só neste celular".
 */
export async function guardarMinhas(minhas: Minhas): Promise<void> {
  const caiu = await lerGuardado<Minhas>(CHAVE_DE_QUEM_CAIU);
  const antes = (await lerMinhas()) ?? caiu;
  const mesmaPessoa = antes?.pessoaId === minhas.pessoaId;
  const sairam = acharAsQueSairam(antes?.equipes ?? [], mesmaPessoa ? minhas.equipes : []);
  const ativa = await lerEquipeAtiva();
  if ((await lerSaida())?.motivo === "entre de novo") await AsyncStorage.removeItem(CHAVE_DA_SAIDA);
  for (const equipe of sairam) {
    const resgatados = await resgatarRascunhos(equipe.id);
    await esquecerEquipe(equipe.id);
    if (mesmaPessoa && (equipe.id === ativa?.id || resgatados.length > 0)) {
      await avisarDaSaida({ motivo: "saiu", equipe: equipe.nome, resgatados });
    }
  }
  await guardar(CHAVE_DAS_EQUIPES, JSON.stringify(minhas));
  // O que não coube no celular quando ela saiu tenta outra vez: pode ter sobrado lugar. E o que ninguém
  // sabe de quem é não vai para a equipe em nome de quem entrou.
  for (const id of await acharEquipesComRascunho()) {
    if (!antes || !minhas.equipes.some((equipe) => equipe.id === id)) await resgatarRascunhos(id);
  }
  if (caiu === null) return;
  // Volta para onde ficou o que ela ainda não enviou.
  const espera =
    mesmaPessoa && caiu.equipes.find(({ id }) => minhas.equipes.some((e) => e.id === id));
  if (espera) await guardarEscolhida(espera.id);
  await AsyncStorage.removeItem(CHAVE_DE_QUEM_CAIU);
}

/** A pessoa saiu porque quis, e já foi avisada do que se perde. */
export async function deixarEquipe(equipeId: string): Promise<void> {
  const minhas = await lerMinhas();
  if (minhas) {
    const equipes = minhas.equipes.filter(({ id }) => id !== equipeId);
    await guardar(CHAVE_DAS_EQUIPES, JSON.stringify({ ...minhas, equipes }));
  }
  await esquecerEquipe(equipeId);
  await apagarRascunhos(equipeId);
}

/** Tudo da equipe, menos os rascunhos. */
async function esquecerEquipe(equipeId: string): Promise<void> {
  await apagarCopia(equipeId);
  await AsyncStorage.multiRemove([
    ...(await acharChaves(prefixoDosEstudos(equipeId))),
    chaveDasLevadas(equipeId),
  ]);
}

/**
 * A entrada deixou de valer sem a pessoa pedir: o banco a recusou, ou o próprio login já a tirou. Sai do
 * aparelho o que é da conta, menos o que ela mudou e a equipe não viu: isso espera ela entrar de novo, com
 * a revisão de onde partiu e o nome de quem é. Se quem entrar for outra pessoa, passa para "Só neste
 * celular". `encerrar` diz se ela ficou mesmo sem sessão; falso é que outra já entrou, e nada aqui muda.
 */
export async function encerrarSemPerder(encerrar: () => Promise<boolean>): Promise<boolean> {
  const [minhas, ativa] = await Promise.all([lerMinhas(), lerEquipeAtiva()]);
  const esperando: string[] = [];
  const equipes: Equipe[] = [];
  for (const equipe of minhas?.equipes ?? []) {
    const nomes = await listarPendentes(equipe.id);
    esperando.push(...nomes);
    if (nomes.length > 0) equipes.push({ ...equipe, membros: [] });
  }
  const espera = minhas !== null && equipes.length > 0;
  if (espera) await guardar(CHAVE_DE_QUEM_CAIU, JSON.stringify({ ...minhas, equipes }));
  const saiu = await encerrar();
  // Avisar o servidor leva um tempo, e alguém pode ter entrado nele.
  const dentro = await lerDonoDaSessao();
  if (!saiu || (minhas !== null && dentro !== null && dentro !== minhas.pessoaId)) {
    if (espera) await AsyncStorage.removeItem(CHAVE_DE_QUEM_CAIU);
    return false;
  }
  await apagarOQueSobrouDaSessao();
  esquecerCopias();
  // O login que tira a sessão sozinho leva a escolhida: a que tem algo a enviar diz mais.
  const equipe = equipes.find(({ id }) => id === ativa?.id) ?? equipes[0] ?? ativa;
  if (equipe) await avisarDaSaida({ motivo: "entre de novo", equipe: equipe.nome, esperando });
  return true;
}

/** Em vez de entrar de novo, a pessoa fica com o que mudou. Diz se coube tudo no celular. */
export async function ficarComOQueEspera(): Promise<boolean> {
  for (const id of await acharEquipesComRascunho()) await resgatarRascunhos(id);
  return (await acharEquipesComRascunho()).length === 0;
}

/**
 * Desligada a equipe, não há mais tela de onde sair: o que ela deixou no aparelho, a sessão inclusive,
 * some na próxima abertura. O que a pessoa desenhou e a equipe não viu vai antes para o celular, e o que
 * não coube espera. Se o aparelho não deixar, a abertura seguinte tenta de novo.
 */
export function limparSeDesligada(): void {
  if (!EQUIPE_LIGADA) void limpar().catch(() => undefined);
}

async function limpar(): Promise<void> {
  await ficarComOQueEspera();
  const daConta = await acharDaConta();
  await AsyncStorage.multiRemove(daConta.filter((chave) => !chave.startsWith(RASCUNHOS)));
}

export type Saida = {
  equipe: string;
} & (
  | {
      motivo: "saiu";
      /** Nomes do que passou para "Só neste celular". */
      resgatados: string[];
    }
  | {
      motivo: "entre de novo";
      /** Nomes do que a equipe ainda não viu, e só vai para ela com a pessoa dentro. */
      esperando: string[];
    }
);

const avisarDaSaida = (saida: Saida) => guardar(CHAVE_DA_SAIDA, JSON.stringify(saida));
export const lerSaida = () => lerGuardado<Saida>(CHAVE_DA_SAIDA);

/** Visto o aviso, ela fica com o que é só dela, como ele disse. */
export async function dispensarSaida(): Promise<void> {
  await mudarDeLugar(null);
  await AsyncStorage.removeItem(CHAVE_DA_SAIDA).catch(() => undefined);
}
