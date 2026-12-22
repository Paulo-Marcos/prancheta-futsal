import { escolherCapa, temCapaValida } from "../tatica/capa";
import { lerTatica } from "../tatica/lerTatica";
import type { Tatica } from "../tatica/tatica";
import { emBytes, emLetras, numeroDasLetras, numeroEmLetras } from "./base62";
import { comprimir, descomprimir, type Fio } from "./compressao";
import { criarEscriba } from "./escriba";
import { percorrerTatica } from "./formato";
import { VOCABULARIO } from "./vocabulario";

/** Sobe quando muda o formato, a compressão, o vocabulário ou a `VERSAO_DO_DESENHO`. */
export const VERSAO_DO_LINK = 1;
/** Endereço da tela que abre o link. O código vem depois de `#`, que o navegador não manda ao site. */
export const CAMINHO_DO_LINK = "/recebida";

/**
 * A moldura é a mesma em toda versão: versão, tamanho do miolo e soma de conferência, em casas fixas.
 * Um app antigo sabe assim distinguir um link novo de um link estragado.
 */
const CASAS = { versao: 1, tamanho: 3, soma: 6 } as const;
const MOLDURA = CASAS.versao + CASAS.tamanho + CASAS.soma;

export type Problema = "incompleto" | "alterado" | "futuro";
export type LinkLido = { tatica: Tatica } | { problema: Problema };

/** O caminho que abre a tática. Falha quando ela não cabe num link. */
export function escreverLink(tatica: Tatica): string {
  const miolo = emLetras(comprimir(conhecer, (fio) => void percorrerTatica(fio, tatica)));
  const codigo = emoldurar(VERSAO_DO_LINK, miolo);
  // O que não se consegue ler de volta não se manda para ninguém.
  if ("problema" in lerLink(codigo)) throw new Error("A tática não passa na conferência.");
  return `${CAMINHO_DO_LINK}#${codigo}`;
}

export function emoldurar(versao: number, miolo: string): string {
  const inicio = numeroEmLetras(versao, CASAS.versao) + numeroEmLetras(miolo.length, CASAS.tamanho);
  return inicio + numeroEmLetras(somar(inicio + miolo), CASAS.soma) + miolo;
}

/** Lê o que vem depois de `#`. Nunca falha: um link pode ter sido escrito por qualquer um. */
export function lerLink(texto: string): LinkLido {
  const codigo = recortar(texto);
  if (codigo === null) return { problema: "incompleto" };
  const versao = numeroDasLetras(codigo.slice(0, CASAS.versao));
  const miolo = codigo.slice(MOLDURA);
  if (versao === 0 || codigo !== emoldurar(versao, miolo)) return { problema: "alterado" };
  if (versao > VERSAO_DO_LINK) return { problema: "futuro" };
  try {
    const tatica = lerTatica(descomprimir(emBytes(miolo), conhecer, percorrerTatica));
    const [{ desenho }] = tatica.variantes;
    return { tatica: temCapaValida(tatica) ? tatica : { ...tatica, capa: escolherCapa(desenho) } };
  } catch {
    return { problema: "alterado" };
  }
}

/** Acha o link numa mensagem inteira e devolve o que vem depois de `#`. Nulo se não há link. */
export function acharLink(mensagem: string): string | null {
  const achado = LINK_NA_MENSAGEM.exec(mensagem);
  return achado && (achado[1] ?? "");
}
/** Há aplicativo que troca o `#` por `%23`. */
const LINK_NA_MENSAGEM = new RegExp(`${CAMINHO_DO_LINK}(?![a-z])/?(?:(?:#|%23)([^]*))?`);

/**
 * Separa o código do que a mensagem colou nele, pelo tamanho que ele mesmo diz ter. Tenta ainda juntar
 * as linhas em que um e-mail o quebrou. Nulo quando falta um pedaço.
 */
function recortar(texto: string): string | null {
  const [seguido = ""] = /^[0-9A-Za-z]*/.exec(texto) ?? [];
  const fim = MOLDURA + numeroDasLetras(seguido.slice(CASAS.versao, CASAS.versao + CASAS.tamanho));
  if (seguido.length < MOLDURA) return null;
  if (seguido.length >= fim) return seguido.slice(0, fim);
  const junto = texto.replace(/\s/g, "").slice(0, fim);
  const inteiro = /^[0-9A-Za-z]*$/.test(junto) && junto.length === fim;
  return inteiro && junto === emoldurar(numeroDasLetras(junto[0]!), junto.slice(MOLDURA))
    ? junto
    : null;
}

/** Prepara os palpites com o vocabulário, igual ao escrever e ao ler. */
function conhecer(fio: Fio) {
  criarEscriba(fio).texto(VOCABULARIO, VOCABULARIO.length);
}

/** CRC-32: pega qualquer letra trocada no caminho. Contra má-fé, quem protege é a conferência. */
function somar(texto: string): number {
  let soma = 0xffffffff;
  for (let i = 0; i < texto.length; i++) {
    soma ^= texto.charCodeAt(i);
    for (let bit = 0; bit < 8; bit++) soma = (soma >>> 1) ^ (soma & 1 ? 0xedb88320 : 0);
  }
  return ~soma >>> 0;
}
