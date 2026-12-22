import { ehIgual, prepararTatica, prepararTreino } from "@/dominio/equipe/documento";
import { nomearCopia } from "@/dominio/tatica/criar";
import { LIMITES } from "@/dominio/tatica/limites";
import type { Tatica } from "@/dominio/tatica/tatica";
import { nomearDia } from "@/dominio/treino/dia";
import { somarMinutosAHora } from "@/dominio/treino/hora";
import type { Treino } from "@/dominio/treino/treino";
import { sortearId } from "../aparelho/registros";
import { taticasNoAparelho } from "../aparelho/taticas";
import { treinosNoAparelho } from "../aparelho/treinos";
import { apagarRascunho, listarRascunhos, type Rascunho } from "./rascunhos";

/**
 * Passa um rascunho para "Só neste celular". Se lá já há outra coisa com o mesmo id, porque ela veio
 * dali, entra ao lado: nunca por cima. Diz se guardou, e falha quando falta espaço.
 */
export async function guardarNoCelular(rascunho: Rascunho): Promise<boolean> {
  return rascunho.tipo === "tatica"
    ? guardarTatica(rascunho.registro)
    : guardarTreino(rascunho.registro);
}

async function guardarTatica(tatica: Tatica): Promise<boolean> {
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

/** Todos os de uma equipe. O que não coube no aparelho continua como rascunho. Devolve os nomes. */
export async function resgatarRascunhos(equipeId: string): Promise<string[]> {
  const nomes: string[] = [];
  for (const rascunho of await listarRascunhos(equipeId)) {
    const { tipo, registro } = rascunho;
    if (!(await guardarNoCelular(rascunho).catch(() => false))) continue;
    await apagarRascunho({ equipeId, tipo, id: registro.id });
    nomes.push(nomearRascunho(rascunho));
  }
  return nomes;
}

/** Os nomes do que a pessoa fez nesta equipe e o servidor ainda não tem. */
export const listarPendentes = async (equipeId: string): Promise<string[]> =>
  (await listarRascunhos(equipeId)).map(nomearRascunho);

export const nomearRascunho = (rascunho: Rascunho): string =>
  rascunho.tipo === "tatica"
    ? rascunho.registro.nome.trim() || "Sem nome"
    : nomearDia(rascunho.registro.dia);
