import type { Bola, Desenho, Movimento, Passo, Peca, Variante } from "../jogada/jogada";
import type { Ponto } from "../quadra/medidas";
import { escolherCapa } from "../tatica/capa";
import { semPassosEmBranco } from "../tatica/criar";
import { limparTatica } from "../tatica/limparTatica";
import type { Tatica } from "../tatica/tatica";
import { limparLinha, tirarMetades } from "../tatica/textos";
import { arrematarTreino, type Item, type Treino } from "../treino/treino";

/**
 * O que vai para a equipe tem só os campos do formato, com textos que o banco aceita. O banco recusa o
 * documento que não voltaria igual, e a tática antiga do aparelho pode ter sobra de outra versão. Os vídeos ficam
 * de fora: o banco ainda não os guarda, e recusaria a tática. Quem leva é avisado antes, na tela.
 */
export function prepararTatica(tatica: Tatica): Tatica {
  const { id, origem, nome, tipo, sistema, texto, capa, variantes } = limparTatica(
    semMetades(tatica),
  );
  const [principal, ...outras] = variantes;
  return {
    id,
    ...(origem !== undefined && { origem }),
    nome,
    tipo,
    ...(sistema !== undefined && { sistema }),
    ...(texto !== undefined && { texto }),
    // Um app antigo aceitava passo negativo na capa.
    capa: { passo: Math.max(0, capa.passo), canto: montarPonto(capa.canto) },
    variantes: [montarVariante(principal), ...outras.map(montarVariante)],
  };
}

export function prepararTreino(treino: Treino): Treino {
  const { versao, id, foco, dia, comeca, termina, local, objetivo, cancelado, roteiro } =
    arrematarTreino(semMetades(treino));
  return {
    versao,
    id,
    foco,
    dia,
    comeca,
    termina,
    local,
    ...(objetivo !== undefined && { objetivo }),
    ...(cancelado && { cancelado }),
    roteiro: roteiro.map(montarItem),
  };
}

function montarItem(item: Item): Item {
  const { id, minutos } = item;
  if (item.tipo === "atividade") return { id, tipo: "atividade", nome: item.nome, minutos };
  const { tatica, variante } = item;
  return {
    id,
    tipo: "tatica",
    minutos,
    tatica: { id: tatica.id, nome: tatica.nome },
    variante: { id: variante.id, nome: variante.nome },
  };
}

function montarVariante({ id, nome, quandoUsar, desenho }: Variante): Variante {
  return { id, nome, quandoUsar, desenho: montarDesenho(desenho) };
}

/** A ordem das peças fica como está: é a em que elas são desenhadas, umas sobre as outras. */
function montarDesenho({ versao, parte, inicio, passos }: Desenho): Desenho {
  return {
    versao,
    ...(parte !== undefined && { parte }),
    inicio: { pecas: porPeca(inicio.pecas, montarPonto), bola: montarBola(inicio.bola) },
    passos: passos.map(montarPasso),
  };
}

function montarPasso({ texto, movimentos, bola, bloqueio }: Passo): Passo {
  return {
    texto,
    movimentos: porPeca(movimentos, montarMovimento),
    bola: montarBola(bola),
    ...(bloqueio !== undefined && { bloqueio }),
  };
}

const montarMovimento = ({ ate, via }: Movimento): Movimento => ({
  ate: montarPonto(ate),
  ...(via !== undefined && { via: montarPonto(via) }),
});
const montarBola = (bola: Bola): Bola => (typeof bola === "string" ? bola : montarPonto(bola));
const montarPonto = ([x, y]: Ponto): Ponto => [x, y];

function porPeca<T>(
  valores: Partial<Record<Peca, T>>,
  montar: (valor: T) => T,
): Partial<Record<Peca, T>> {
  return Object.fromEntries(
    Object.entries(valores).map(([peca, valor]) => [peca, montar(valor as T)]),
  );
}

/** Todo texto de dentro sem metade de emoji. */
function semMetades<T>(valor: T): T {
  if (typeof valor === "string") return tirarMetades(valor) as T;
  if (Array.isArray(valor)) return valor.map(semMetades) as T;
  if (typeof valor !== "object" || valor === null) return valor;
  return Object.fromEntries(
    Object.entries(valor).map(([campo, dentro]) => [campo, semMetades(dentro)]),
  ) as T;
}

/**
 * Um rascunho guardado no meio da edição, pronto para voltar a ser editado em qualquer das telas: sem o
 * passo aberto em branco, com a capa do que está desenhado e com um nome, se a pessoa o tinha apagado.
 */
export function retomarTatica(rascunho: Tatica, guardada: Tatica | undefined): Tatica {
  const tatica = semPassosEmBranco(rascunho);
  return {
    ...tatica,
    nome: limparLinha(tatica.nome) || guardada?.nome || "Sem nome",
    capa: escolherCapa(tatica.variantes[0].desenho),
  };
}

/** Se dizem a mesma coisa. A ordem dos campos não conta, e o campo vazio é como o que não veio. */
export function ehIgual(a: unknown, b: unknown): boolean {
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return a === b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const campos = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...campos].every((campo) =>
    ehIgual((a as Record<string, unknown>)[campo], (b as Record<string, unknown>)[campo]),
  );
}
