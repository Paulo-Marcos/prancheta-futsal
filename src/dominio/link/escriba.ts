import { PECAS, type Peca } from "../jogada/jogada";
import type { Ponto } from "../quadra/medidas";
import { embaralhar, type Fio } from "./compressao";

/** Quatro variantes de oito passos com os textos cheios usam um quarto disto. */
const MAXIMO_DE_BYTES = 40_000;
/** Em centímetros. Põe acima de zero o que fica atrás da linha do gol. */
const DESLOCAMENTO = 200;
/** Marca, no número da peça, de quem corre em curva. */
const EM_CURVA = 16;

const FIM = -1;
const ORDENS_DO_TEXTO = [0, 1, 2, 3, 4, 6];
const ORDENS_DOS_NUMEROS = [0, 1, 2, 4];

// O lugar na lista entra na compressão: campo novo vai no fim.
const CAMPOS = [
  "capa",
  "variantes",
  "pecas",
  "passos",
  "movimentos",
  "peca",
  "bola",
  "bloqueio",
  "parte",
];
type Campo =
  "capa" | "variantes" | "pecas" | "passos" | "movimentos" | "peca" | "bola" | "bloqueio" | "parte";

/**
 * Leva texto, número, ponto e lista ao fio, com a situação em que cada um aparece. Cada função recebe
 * o valor de quem escreve, ou nada de quem lê, e devolve o que ficou no link.
 */
export function criarEscriba(fio: Fio) {
  let bytes = 0;
  const letras: number[] = [];
  const numeros: number[] = [];
  let palavra = 0;
  /** Onde cada peça foi vista por último: costuma ir ao mesmo lugar na outra variante. */
  let lugares: Record<string, number> = {};

  function levar(byte: number, contextos: readonly number[]): number {
    if (++bytes > MAXIMO_DE_BYTES) throw new Error("A tática é grande demais para um link.");
    return fio(byte, contextos);
  }

  function byteDoTexto(byte: number): number {
    const lido = levar(byte, [...ORDENS_DO_TEXTO.map((ordem) => final(letras, ordem)), palavra]);
    letras.push(lido);
    palavra = ehLetra(lido) ? embaralhar(palavra, lido) : 0;
    return lido;
  }

  function byteDoNumero(byte: number, campo: number, lugar = 0): number {
    const contextos = ORDENS_DOS_NUMEROS.map((ordem) => embaralhar(final(numeros, ordem), campo));
    const lido = levar(byte, [...contextos, embaralhar(lugar, campo)]);
    numeros.push(lido);
    return lido;
  }

  /** Até três bytes por letra. Aceita qualquer uma, até meio emoji cortado pelo limite do campo. */
  function letra(codigo: number): number {
    const primeiro = byteDoTexto(primeiroByte(codigo));
    if (primeiro === 0) return FIM;
    if (primeiro < 0x80) return primeiro;
    const seis = (desvio: number) => byteDoTexto(0x80 | ((codigo >> desvio) & 0x3f)) & 0x3f;
    if (primeiro < 0xe0) return ((primeiro & 0x1f) << 6) | seis(0);
    return ((primeiro & 0x0f) << 12) | (seis(6) << 6) | seis(0);
  }

  function texto(valor: string | undefined, maximo: number): string {
    const inteiro = valor ?? "";
    let lido = "";
    for (;;) {
      const codigo = letra(lido.length < inteiro.length ? inteiro.charCodeAt(lido.length) : FIM);
      if (codigo === FIM) return lido;
      if (lido.length === maximo) throw new Error(`Um texto passa de ${maximo} letras.`);
      lido += String.fromCharCode(codigo);
    }
  }

  function numero(campo: Campo, valor: number | undefined, maximo: number): number {
    const lido = byteDoNumero(valor ?? 0, CAMPOS.indexOf(campo));
    if (lido > maximo) throw new Error(`${campo} passa de ${maximo}.`);
    return lido;
  }

  function ponto(de: Peca | "curva" | "bola" | "capa", valor?: Ponto): Ponto {
    const onde = lugares[de] ?? 0;
    const medida = (eixo: 0 | 1) => {
      const inteiro = Math.round((valor?.[eixo] ?? 0) * 100) + DESLOCAMENTO;
      const alto = byteDoNumero(inteiro >> 8, 20 + eixo, onde);
      return alto * 256 + byteDoNumero(inteiro & 0xff, 22 + eixo, onde);
    };
    const [x, y] = [medida(0), medida(1)];
    lugares[de] = embaralhar(embaralhar(x, y), de.charCodeAt(0) * 256 + de.length);
    return [(x - DESLOCAMENTO) / 100, (y - DESLOCAMENTO) / 100];
  }

  return {
    texto,
    numero,
    ponto,
    peca(valor?: Peca, emCurva = false): [peca: Peca, emCurva: boolean] {
      const indice = valor ? PECAS.indexOf(valor) : 0;
      const lido = numero("peca", indice + (emCurva ? EM_CURVA : 0), EM_CURVA * 2);
      const peca = PECAS[lido % EM_CURVA];
      if (!peca) throw new Error("Peça desconhecida.");
      return [peca, lido >= EM_CURVA];
    },
    lista<T, L>(campo: Campo, itens: readonly T[] | undefined, maximo: number, item: (i?: T) => L) {
      const quantos = numero(campo, itens?.length, maximo);
      return Array.from({ length: quantos }, (_, i) => item(itens?.[i]));
    },
    esvaziarQuadra() {
      lugares = {};
    },
  };
}
export type Escriba = ReturnType<typeof criarEscriba>;

function primeiroByte(codigo: number): number {
  if (codigo === FIM) return 0;
  // O zero é o fim do texto: a letra de código zero vai em dois bytes.
  if (codigo > 0 && codigo < 0x80) return codigo;
  return codigo < 0x800 ? 0xc0 | (codigo >> 6) : 0xe0 | (codigo >> 12);
}

function ehLetra(byte: number): boolean {
  return byte >= 0x80 || (byte | 0x20) >= 0x61;
}

/** Os últimos bytes, resumidos num número. */
function final(historia: readonly number[], quantos: number): number {
  let resumo = quantos;
  for (let i = Math.max(0, historia.length - quantos); i < historia.length; i++) {
    resumo = embaralhar(resumo, historia[i]!);
  }
  return resumo;
}
