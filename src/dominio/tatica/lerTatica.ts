import { parteDe, VERSAO_DO_DESENHO, type Variante } from "../jogada/jogada";
import { lerDesenho } from "../jogada/validarDesenho";
import type { Tatica } from "./tatica";
import { limparTipo, TAMANHO_DO_TIPO } from "./tipos";
import { lerVideos } from "./videos";

/**
 * Lê uma tática de fora ou falha dizendo por quê. Todo desenho dela passa por `lerDesenho`. Só o vídeo ruim não
 * a reprova: ele fica de fora.
 */
export function lerTatica(valor: unknown): Tatica {
  if (!ehObjeto(valor)) throw new Error("A tática não é um objeto.");
  const { id, nome, tipo, sistema, texto, capa, variantes } = valor;
  if (!temTexto(id) || !temTexto(nome)) throw new Error("A tática precisa de id e nome.");
  if (!ehTipo(tipo)) {
    throw new Error(`O tipo é um texto de 1 a ${TAMANHO_DO_TIPO} letras, sem espaço sobrando.`);
  }
  if (!ehTextoOpcional(sistema) || !ehTextoOpcional(texto)) {
    throw new Error("Sistema e orientação são texto.");
  }
  if (!ehCapa(capa)) throw new Error("A capa precisa de passo e canto.");
  if (!Array.isArray(variantes) || variantes.length === 0) {
    throw new Error("A tática precisa de pelo menos uma variante.");
  }
  for (const variante of variantes) conferirVariante(variante);
  if (new Set((variantes as Variante[]).map(({ desenho }) => parteDe(desenho))).size > 1) {
    throw new Error("As variantes são de partes diferentes da quadra.");
  }
  if (new Set(variantes.map(({ id: deVariante }) => deVariante)).size < variantes.length) {
    throw new Error("Duas variantes têm o mesmo id.");
  }
  if (valor.videos === undefined) return valor as Tatica;
  const { videos, ...semVideos } = valor;
  const bons = lerVideos(videos);
  return { ...semVideos, ...(bons.length > 0 && { videos: bons }) } as Tatica;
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
  return typeof valor === "string" && valor.trim() !== "";
}

function ehTextoOpcional(valor: unknown): valor is string | undefined {
  return valor === undefined || typeof valor === "string";
}
