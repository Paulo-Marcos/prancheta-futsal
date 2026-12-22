import { apagarPasso, passoEmBranco } from "@/dominio/jogada/edicao";
import type { Desenho, Variante } from "@/dominio/jogada/jogada";
import { trocarDesenho } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";

/** O que está aberto no editor: a tática, a variante e o passo. */
export type Edicao = { tatica: Tatica; varianteId: string; passo: number };

/** Guarda a edição inteira a cada mudança: desfazer devolve também o passo onde ela aconteceu. */
export type Historico = {
  agora: Edicao;
  antes: readonly Edicao[];
  /** Mudanças seguidas do mesmo grupo, como as letras de um texto, desfazem-se de uma vez. */
  grupo: string | null;
};

/** Sem variante pedida, ou se ela não existe mais, abre na principal. */
export function abrirHistorico(tatica: Tatica, pedida = ""): Historico {
  const { id } = varianteAberta({ tatica, varianteId: pedida, passo: 0 });
  const agora = { tatica, varianteId: id, passo: 0 };
  return { agora, antes: [], grupo: null };
}

export function varianteAberta({ tatica, varianteId }: Edicao): Variante {
  return tatica.variantes.find(({ id }) => id === varianteId) ?? tatica.variantes[0];
}

export function mudar(
  historico: Historico,
  como: (edicao: Edicao) => Edicao,
  grupo: string | null = null,
): Historico {
  const { agora, antes } = historico;
  const nova = como(agora);
  if (nova === agora) return historico;
  const mesmoGrupo = grupo !== null && grupo === historico.grupo;
  return { agora: nova, antes: mesmoGrupo ? antes : [...antes, agora], grupo };
}

export function mudarDesenho(edicao: Edicao, como: (desenho: Desenho) => Desenho): Edicao {
  const { id, desenho } = varianteAberta(edicao);
  const novo = como(desenho);
  return novo === desenho ? edicao : { ...edicao, tatica: trocarDesenho(edicao.tatica, id, novo) };
}

export function desfazer(historico: Historico): Historico {
  const anterior = historico.antes.at(-1);
  if (!anterior) return historico;
  return { agora: anterior, antes: historico.antes.slice(0, -1), grupo: null };
}

/** Anda pela tática sem que isso conte como mudança. */
export function navegar(historico: Historico, para: Partial<Edicao>): Historico {
  return { ...historico, agora: { ...historico.agora, ...para }, grupo: null };
}

/** Passo em branco não fica para trás: some quando a pessoa sai dele. */
export function largarPassoVazio(historico: Historico): { historico: Historico; largado: boolean } {
  const { agora } = historico;
  const { desenho } = varianteAberta(agora);
  const { passo } = agora;
  const largado = passoEmBranco(desenho, passo);
  if (!largado) return { historico, largado };
  const semEle = mudarDesenho(agora, (atual) => apagarPasso(atual, passo));
  return { historico: navegar(historico, { ...semEle, passo: passo - 1 }), largado };
}
