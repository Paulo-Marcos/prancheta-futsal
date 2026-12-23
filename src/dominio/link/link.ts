import { parteDe } from "../jogada/jogada";
import { escolherCapa, temCapaValida } from "../tatica/capa";
import { lerTatica } from "../tatica/lerTatica";
import { limparTatica, limparTextos } from "../tatica/limparTatica";
import type { Tatica } from "../tatica/tatica";
import { tirarInvisiveis } from "../tatica/textos";
import { emBytes, emLetras, numeroDasLetras, numeroEmLetras } from "./base62";
import { comprimir, descomprimir, type Fio } from "./compressao";
import { criarEscriba } from "./escriba";
import { percorrerTatica } from "./formato";
import { VOCABULARIO } from "./vocabulario";

/** Sobe quando muda o formato, a compressão, o vocabulário ou a `VERSAO_DO_DESENHO`. */
export const VERSAO_DO_LINK = 3;
/**
 * A versão 2 não leva vídeo, e a 1 também não diz a parte da quadra. A tática que não tem o que falta nelas segue
 * nelas: todo app já instalado a abre.
 */
const VERSAO_SEM_VIDEOS = 2;
const VERSAO_SEM_PARTE = 1;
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
  // A guardada por um app antigo pode ter o que a leitura do link recusa.
  const limpa = limparTatica(tatica);
  const versao = escolherVersao(limpa);
  const percorrer = (fio: Fio) => void percorrerTatica(fio, limpa, oQueLeva(versao));
  const codigo = emoldurar(versao, emLetras(comprimir(conhecer, percorrer)));
  // O que não se consegue ler de volta não se manda para ninguém.
  if ("problema" in lerLink(codigo)) throw new Error("A tática não passa na conferência.");
  return `${CAMINHO_DO_LINK}#${codigo}`;
}

/** A mais antiga em que ela cabe inteira. */
function escolherVersao({ videos = [], variantes }: Tatica): number {
  if (videos.length > 0) return VERSAO_DO_LINK;
  return parteDe(variantes[0].desenho) === "ataque" ? VERSAO_SEM_PARTE : VERSAO_SEM_VIDEOS;
}

const oQueLeva = (versao: number) => ({
  comParte: versao > VERSAO_SEM_PARTE,
  comVideos: versao > VERSAO_SEM_VIDEOS,
});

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
    const ler = (fio: Fio) => percorrerTatica(fio, undefined, oQueLeva(versao));
    const recebida = descomprimir(emBytes(miolo), conhecer, ler);
    // Quem escreveu pode não ter usado o app: o texto se limpa aqui, antes da conferência de sempre.
    const tatica = lerTatica(limparTextos(recebida));
    const [{ desenho }] = tatica.variantes;
    return { tatica: temCapaValida(tatica) ? tatica : { ...tatica, capa: escolherCapa(desenho) } };
  } catch {
    return { problema: "alterado" };
  }
}

/**
 * Acha a tática numa mensagem inteira: com mais de um link, vale o primeiro que abre. Nulo se não há
 * link nenhum.
 */
export function lerMensagem(mensagem: string): LinkLido | null {
  // Um e-mail quebra a linha em qualquer lugar do endereço. Sem espaços o link volta a ser um só, e o
  // que vier colado depois dele sobra no fim.
  const juntos = lerLinks(tirarInvisiveis(mensagem));
  const inteiro = juntos.find(abriu) ?? juntos.find(ehFuturo);
  // Num link cortado, o que colou parece uma alteração: o motivo certo está na mensagem como veio.
  return inteiro ?? lerLinks(mensagem)[0] ?? juntos[0] ?? null;
}

const abriu = (link: LinkLido) => "tatica" in link;
const ehFuturo = (link: LinkLido) => "problema" in link && link.problema === "futuro";

/** Uma conversa tem poucos. O resto é alguém tentando travar o app. */
const MAXIMO_DE_LINKS = 20;

function lerLinks(texto: string): LinkLido[] {
  const links: LinkLido[] = [];
  for (const [, codigo = ""] of texto.matchAll(LINK_NA_MENSAGEM)) {
    links.push(lerLink(codigo));
    if (links.length === MAXIMO_DE_LINKS) break;
  }
  return links;
}
/** Há rede social que acrescenta `?…` antes do `#`, e aplicativo que troca o `#` por `%23`. */
const LINK_NA_MENSAGEM = new RegExp(
  `${CAMINHO_DO_LINK}(?![a-z])/?(?:\\?[^#\\s]*?(?=#|%23))?(?:(?:#|%23)([0-9A-Za-z]*))?`,
  "g",
);

/** Separa o código do que veio colado nele, pelo tamanho que ele mesmo diz ter. Nulo se falta um pedaço. */
function recortar(texto: string): string | null {
  const [seguido = ""] = /^[0-9A-Za-z]*/.exec(texto) ?? [];
  if (seguido.length < MOLDURA) return null;
  const tamanho = seguido.slice(CASAS.versao, CASAS.versao + CASAS.tamanho);
  const fim = MOLDURA + numeroDasLetras(tamanho);
  return seguido.length < fim ? null : seguido.slice(0, fim);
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
