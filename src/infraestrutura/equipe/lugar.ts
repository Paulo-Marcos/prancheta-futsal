import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Equipe } from "@/dominio/equipe/equipe";
import { acharAsQueSairam, acharEquipeAtiva } from "@/dominio/equipe/lugar";
import { guardar, ler } from "../aparelho/memoria";
import { acharDaConta } from "./daConta";
import { apagarCopia } from "./copia";
import { esquecerCopias } from "./copiasSemLugar";
import {
  CHAVE_DA_SESSAO,
  CHAVE_DE_QUEM_CAIU,
  CHAVE_DO_CELULAR,
  SIM,
  espera,
  guardarEscolhida,
  lerDonoDaSessao,
  lerEscolhida,
  lerQuemSai,
} from "./lembrado";
import {
  CHAVE_DA_SAIDA,
  CHAVE_DAS_EQUIPES,
  lerGuardado,
  lerMinhas,
  lerSaida,
  type Minhas,
  type Saida,
} from "./minhas";
import { acharRascunhos, apagarRascunho, type Alvo, type DeQuem } from "./rascunhos";
import { apagarEstudos } from "./estudos";
import { chaveDasLevadas } from "./levadas";
import { listarPendentes, resgatar, type Resgate } from "./resgate";
import { esquecerUltima } from "./ultimaEquipe";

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
  esquecerUltima();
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
  if ((await lerSaida())?.motivo === "entre de novo") {
    adiado = false;
    await AsyncStorage.removeItem(CHAVE_DA_SAIDA);
  }
  for (const { id } of sairam) {
    await esquecerEquipe(id, mesmaPessoa ? undefined : minhas.pessoaId);
    // O estudo de outra pessoa espera ela voltar.
    if (mesmaPessoa) await apagarEstudos({ equipeId: id, pessoaId: minhas.pessoaId });
  }
  const guardou = await guardar(CHAVE_DAS_EQUIPES, JSON.stringify(minhas));
  // Num aparelho cheio, as equipes de quem saiu não podem continuar valendo para quem entrou.
  if (!guardou && !mesmaPessoa) await AsyncStorage.removeItem(CHAVE_DAS_EQUIPES);
  const { guardados, semLugar } = await resgatarOsSemEquipe(minhas);
  for (const equipe of mesmaPessoa ? sairam : []) {
    const daqui = ({ equipeId }: Alvo) => equipeId === equipe.id;
    if (equipe.id !== ativa?.id && ![...guardados, ...semLugar].some(daqui)) continue;
    const resgatados = guardados.filter(daqui).map(({ nome }) => nome);
    await avisarDaSaida({ motivo: "saiu", equipe: equipe.nome, resgatados });
  }
  if (caiu === null) return;
  // Volta para onde ficou o que ela ainda não enviou.
  const espera =
    mesmaPessoa && caiu.equipes.find(({ id }) => minhas.equipes.some((e) => e.id === id));
  if (espera) await guardarEscolhida(espera.id);
  await AsyncStorage.removeItem(CHAVE_DE_QUEM_CAIU);
}

/**
 * A pessoa saiu porque quis, e já foi avisada do que se perde. O que não estava no aviso fica com ela. Se
 * outra entrou enquanto o servidor respondia, a equipe pode ser dela também: só sai o que é de quem saiu.
 */
export async function deixarEquipe(deQuem: DeQuem, avisados: readonly Alvo[]): Promise<void> {
  const { equipeId, pessoaId } = deQuem;
  const minhas = await lerMinhas();
  if (minhas?.pessoaId === pessoaId) {
    const equipes = minhas.equipes.filter(({ id }) => id !== equipeId);
    await guardar(CHAVE_DAS_EQUIPES, JSON.stringify({ ...minhas, equipes }));
  }
  const dentro = await lerDonoDaSessao();
  if (dentro === null || dentro === pessoaId) await esquecerEquipe(equipeId);
  else await apagarCopia(equipeId, dentro);
  await apagarEstudos(deQuem);
  for (const alvo of avisados) await apagarRascunho(alvo);
}

/** Tudo da equipe, menos o que alguém fez e ela ainda não viu. */
async function esquecerEquipe(equipeId: string, menosDe?: string): Promise<void> {
  await apagarCopia(equipeId, menosDe);
  await AsyncStorage.removeItem(chaveDasLevadas(equipeId));
}

/**
 * O que não tem mais como ir para uma equipe daqui passa para "Só neste celular": o de outra conta, e o
 * de uma equipe em que a pessoa não está mais. Sem ninguém dentro, só espera o de quem a entrada deixou
 * de valer.
 */
async function resgatarOsSemEquipe(minhas: Minhas | null): Promise<Resgate> {
  const alvos = await acharRascunhos();
  if (alvos.length === 0) return { guardados: [], semLugar: [] };
  const quem = minhas ?? (await lerGuardado<Minhas>(CHAVE_DE_QUEM_CAIU));
  const temEquipe = ({ equipeId, pessoaId }: Alvo) =>
    pessoaId === quem?.pessoaId && (!minhas || minhas.equipes.some(({ id }) => id === equipeId));
  return resgatar(alvos.filter((alvo) => !temEquipe(alvo)));
}

/** A pessoa já viu o aviso, e ele ainda tem o que dizer: volta na próxima vez que o app abrir. */
let adiado = false;

/** O que a tela diz antes de mostrar a lista. A cada leitura, o que não tinha cabido tenta de novo. */
export async function conferirSaida(): Promise<Saida | null> {
  const { guardados, semLugar } = await resgatarOsSemEquipe(await lerMinhas());
  let saida = await lerSaida();
  if (saida?.motivo === "saiu" && guardados.length > 0) {
    const resgatados = [...saida.resgatados, ...guardados.map(({ nome }) => nome)];
    saida = { ...saida, resgatados };
    await avisarDaSaida(saida);
  }
  if (adiado) return null;
  if (semLugar.length === 0 || saida?.motivo === "entre de novo") return saida;
  const faltam = semLugar.map(({ nome }) => nome);
  return saida ? { ...saida, semLugar: faltam } : { motivo: "não coube", semLugar: faltam };
}

/**
 * A entrada deixou de valer sem a pessoa pedir: o banco a recusou, ou o próprio login já a tirou. Sai do
 * aparelho o que é da conta, menos o que ela mudou e a equipe não viu: isso espera ela entrar de novo, com
 * a revisão de onde partiu e o nome de quem é. Se quem entrar for outra pessoa, passa para "Só neste
 * celular". `encerrar` diz se ela ficou mesmo sem sessão; falso é que outra já entrou, e nada aqui muda.
 */
export async function encerrarSemPerder(encerrar: () => Promise<boolean>): Promise<boolean> {
  const [minhas, ativa, quemSai] = await Promise.all([lerMinhas(), lerEquipeAtiva(), lerQuemSai()]);
  // Quem pediu para sair já soube do que se perde, e não tem o que esperar.
  const quis = minhas !== null && quemSai === minhas.pessoaId;
  const pendentes = minhas && !quis ? await listarPendentes(minhas.pessoaId) : [];
  const equipes = (minhas?.equipes ?? [])
    .filter(({ id }) => pendentes.some(({ equipeId }) => equipeId === id))
    .map((equipe) => ({ ...equipe, membros: [] }));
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
  const esperando = pendentes.map(({ nome }) => nome);
  if (equipe && !quis) {
    await avisarDaSaida({ motivo: "entre de novo", equipe: equipe.nome, esperando });
  }
  return true;
}

/** Em vez de entrar de novo, a pessoa fica com o que mudou. Diz se coube tudo no celular. */
export async function ficarComOQueEspera(): Promise<boolean> {
  await resgatar(await acharRascunhos());
  return (await acharRascunhos()).length === 0;
}

function avisarDaSaida(saida: Saida): Promise<boolean> {
  adiado = false;
  return guardar(CHAVE_DA_SAIDA, JSON.stringify(saida));
}

/**
 * Visto o aviso, ela fica com o que é só dela, como ele disse. O que ainda espera por ela, para entrar de
 * novo ou para caber no celular, continua onde está, e o aviso volta quando o app abrir outra vez.
 */
export async function dispensarSaida(saida: Saida): Promise<void> {
  adiado =
    saida.motivo === "entre de novo" ? saida.esperando.length > 0 : Boolean(saida.semLugar?.length);
  if (adiado && saida.motivo === "entre de novo") return;
  await mudarDeLugar(null);
  if (!adiado) await AsyncStorage.removeItem(CHAVE_DA_SAIDA).catch(() => undefined);
}

/**
 * Tira o que é da conta quando a sessão já saiu sem passar por `encerrarSessao`: o login tira sozinho a
 * que não se renova mais. A entrada que outra aba começou guarda o começo dela junto da sessão, e continua.
 */
async function apagarOQueSobrouDaSessao(): Promise<void> {
  const chaves = await acharDaConta();
  await AsyncStorage.multiRemove(
    chaves.filter((chave) => !espera(chave) && !chave.startsWith(CHAVE_DA_SESSAO)),
  );
}
