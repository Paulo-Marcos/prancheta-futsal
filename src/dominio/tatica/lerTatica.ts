import { VERSAO_DO_DESENHO } from "../jogada/jogada";
import { lerDesenho } from "../jogada/validarDesenho";
import type { Tatica } from "./tatica";
import { ehVisivel, limparLinha, limparTexto } from "./textos";
import { limparTipo, TAMANHO_DO_TIPO } from "./tipos";

/**
 * Lê uma tática de fora ou falha dizendo por quê. Todo desenho dela passa por `lerDesenho`, e todo
 * texto sai limpo: pode ter sido escrito fora do app.
 */
export function lerTatica(valor: unknown): Tatica {
  const tatica = limpar(valor, TEXTOS);
  if (!ehObjeto(tatica)) throw new Error("A tática não é um objeto.");
  const { id, origem, nome, tipo, sistema, texto, capa, variantes } = tatica;
  if (!temTexto(id) || !temTexto(nome)) throw new Error("A tática precisa de id e nome.");
  if (!ehTipo(tipo)) {
    throw new Error(`O tipo é um texto de 1 a ${TAMANHO_DO_TIPO} letras, sem espaço sobrando.`);
  }
  if (![origem, sistema, texto].every(ehTextoOpcional)) {
    throw new Error("Origem, sistema e orientação são texto.");
  }
  if (!ehCapa(capa)) throw new Error("A capa precisa de passo e canto.");
  if (!Array.isArray(variantes) || variantes.length === 0) {
    throw new Error("A tática precisa de pelo menos uma variante.");
  }
  for (const variante of variantes) conferirVariante(variante);
  if (new Set(variantes.map(({ id: deVariante }) => deVariante)).size < variantes.length) {
    throw new Error("Duas variantes têm o mesmo id.");
  }
  return tatica as unknown as Tatica;
}

type Limpeza = ((texto: string) => string) | { readonly [campo: string]: Limpeza };

/** Orientação e quando usar são os campos de várias linhas no editor; os outros têm uma só. */
const TEXTOS: Limpeza = {
  nome: limparLinha,
  tipo: limparLinha,
  sistema: limparLinha,
  texto: limparTexto,
  variantes: {
    nome: limparLinha,
    quandoUsar: limparTexto,
    desenho: { passos: { texto: limparLinha } },
  },
};

/**
 * O valor com os textos limpos, ou ele mesmo se nada mudou. O que não tem o formato esperado passa,
 * para ser recusado depois.
 */
function limpar(valor: unknown, limpeza: Limpeza): unknown {
  if (typeof limpeza === "function") return typeof valor === "string" ? limpeza(valor) : valor;
  if (Array.isArray(valor)) {
    const limpos = valor.map((item) => limpar(item, limpeza));
    return limpos.some((item, i) => item !== valor[i]) ? limpos : valor;
  }
  if (!ehObjeto(valor)) return valor;
  let limpo = valor;
  for (const [campo, dele] of Object.entries(limpeza)) {
    const novo = limpar(valor[campo], dele);
    if (novo !== valor[campo]) limpo = { ...limpo, [campo]: novo };
  }
  return limpo;
}

/** Feita por um app mais novo: este não sabe ler, mas ela não está estragada. */
export function ehDeVersaoFutura(valor: unknown): boolean {
  if (!ehObjeto(valor) || !Array.isArray(valor.variantes)) return false;
  return valor.variantes.some(
    (variante) =>
      ehObjeto(variante) &&
      ehObjeto(variante.desenho) &&
      Number(variante.desenho.versao) > VERSAO_DO_DESENHO,
  );
}

function conferirVariante(valor: unknown): void {
  if (!ehObjeto(valor) || !temTexto(valor.id) || !temTexto(valor.nome)) {
    throw new Error("A variante precisa de id e nome.");
  }
  if (typeof valor.quandoUsar !== "string") throw new Error(`${valor.nome}: falta quando usar.`);
  lerDesenho(valor.desenho);
}

function ehCapa(valor: unknown): valor is Tatica["capa"] {
  if (!ehObjeto(valor) || !Array.isArray(valor.canto)) return false;
  const { passo, canto } = valor;
  return Number.isInteger(passo) && canto.length === 2 && canto.every(Number.isFinite);
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/** Tipo que o app não conhece vale: a lista é aberta. */
export function ehTipo(valor: unknown): valor is string {
  return temTexto(valor) && valor === limparTipo(valor) && valor.length <= TAMANHO_DO_TIPO;
}

function temTexto(valor: unknown): valor is string {
  return typeof valor === "string" && ehVisivel(valor);
}

function ehTextoOpcional(valor: unknown): boolean {
  return valor === undefined || typeof valor === "string";
}
