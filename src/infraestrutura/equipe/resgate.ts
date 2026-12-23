import { ehIgual, prepararTatica, prepararTreino } from "@/dominio/equipe/documento";
import { nomearCopia } from "@/dominio/tatica/criar";
import { LIMITES } from "@/dominio/tatica/limites";
import type { Tatica } from "@/dominio/tatica/tatica";
import { limparLinha } from "@/dominio/tatica/textos";
import { nomearDia } from "@/dominio/treino/dia";
import { somarMinutosAHora } from "@/dominio/treino/hora";
import type { Treino } from "@/dominio/treino/treino";
import { sortearId } from "../aparelho/registros";
import { taticasNoAparelho } from "../aparelho/taticas";
import { treinosNoAparelho } from "../aparelho/treinos";
import {
  acharRascunhos,
  apagarRascunho,
  chaveDoRascunho,
  ehDeOutraAba,
  lerRascunho,
  type Alvo,
  type Rascunho,
} from "./rascunhos";

/**
 * Passa um rascunho para "Só neste celular". Se lá já há outra coisa com o mesmo id, porque ela veio
 * dali, entra ao lado: nunca por cima. Diz se guardou, e falha quando falta espaço.
 */
export async function guardarNoCelular(rascunho: Rascunho): Promise<boolean> {
  return rascunho.tipo === "tatica"
    ? guardarTatica(rascunho.registro)
    : guardarTreino(rascunho.registro);
}

async function guardarTatica(rascunho: Tatica): Promise<boolean> {
  // Quem fechou o app com o nome apagado não perde o desenho por isso.
  const tatica = { ...rascunho, nome: limparLinha(rascunho.nome) || SEM_NOME };
  const { taticas, danificadas, futuras } = await taticasNoAparelho.ler();
  const la = taticas.find(({ id }) => id === tatica.id);
  if (la && ehIgual(prepararTatica(la), prepararTatica(tatica))) return true;
  const ocupado = la !== undefined || [...danificadas, ...futuras].includes(tatica.id);
  return taticasNoAparelho.guardar(
    ocupado ? { ...tatica, id: sortearId(), nome: nomearCopia(tatica.nome, LIMITES.nome) } : tatica,
  );
}

async function guardarTreino(treino: Treino): Promise<boolean> {
  const { bons, danificados, futuros } = await treinosNoAparelho.ler();
  const la = bons.find(({ id }) => id === treino.id);
  if (la && ehIgual(prepararTreino(la), prepararTreino(treino))) return true;
  const ocupado = la !== undefined || [...danificados, ...futuros].includes(treino.id);
  const completo: Treino = {
    ...treino,
    foco: treino.foco.trim() || "Sem foco",
    local: treino.local.trim() || "Sem local",
    termina:
      treino.termina === treino.comeca ? somarMinutosAHora(treino.comeca, 90) : treino.termina,
  };
  return treinosNoAparelho.guardar(ocupado ? { ...completo, id: sortearId() } : completo);
}

/**
 * Duas abas na mesma tática dividem um rascunho só. Antes de esta escrever por cima do que outra deixou e
 * a pessoa não viu aqui, ele vai para "Só neste celular".
 */
export async function guardarODeOutraAba(alvo: Alvo, aberto: Rascunho | undefined): Promise<void> {
  const guardado = await lerRascunho(alvo);
  if (guardado && ehDeOutraAba(guardado, aberto)) await guardarNoCelular(guardado);
}

export type Resgate = {
  /** Passaram para "Só neste celular". */
  guardados: Nomeado[];
  /** Não couberam: continuam como rascunho. */
  semLugar: Nomeado[];
};

/** Passa para "Só neste celular". O que este app não consegue abrir fica onde está. */
export async function resgatar(alvos: readonly Alvo[]): Promise<Resgate> {
  const resgate: Resgate = { guardados: [], semLugar: [] };
  for (const alvo of alvos) {
    const rascunho = await lerRascunho(alvo);
    if (!rascunho) continue;
    const pendente = { ...alvo, nome: nomearRascunho(rascunho) };
    const coube = await guardarNoCelular(rascunho).catch(() => false);
    if (coube) await apagarRascunho(alvo);
    resgate[coube ? "guardados" : "semLugar"].push(pendente);
  }
  return resgate;
}

/** Com o nome pelo qual a pessoa o conhece. */
export type Nomeado = Alvo & { nome: string };
/** E a chave em que está no aparelho, para apagar só o que se avisou. */
export type Pendente = Nomeado & { chave: string };

/** Em todas as equipes, também as em que ela não está mais, e também o que este app não abre. */
export async function listarPendentes(pessoaId: string): Promise<Pendente[]> {
  const dela = (await acharRascunhos()).filter((alvo) => alvo.pessoaId === pessoaId);
  return Promise.all(
    dela.map(async (alvo) => {
      const rascunho = await lerRascunho(alvo);
      const nome = rascunho ? nomearRascunho(rascunho) : SEM_ABRIR[alvo.tipo];
      return { ...alvo, nome, chave: chaveDoRascunho(alvo) };
    }),
  );
}
const SEM_NOME = "Sem nome";
const SEM_ABRIR = { tatica: "uma tática que não abre", treino: "um treino que não abre" };

export const nomearRascunho = (rascunho: Rascunho): string =>
  rascunho.tipo === "tatica"
    ? rascunho.registro.nome.trim() || SEM_NOME
    : nomearDia(rascunho.registro.dia);
