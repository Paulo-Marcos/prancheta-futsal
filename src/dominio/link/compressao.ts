/**
 * Compressão própria, para o link caber numa mensagem: adivinha cada bit pelo que veio antes e grava
 * só a surpresa. Quem lê refaz os mesmos palpites, então a conta é toda em inteiros: um arredondamento
 * diferente entre dois celulares estragaria a leitura.
 *
 * Mudar qualquer número daqui muda o que um link já enviado quer dizer: sobe a `VERSAO_DO_LINK`.
 */

/** Escreve o byte, ou o lê e devolve. Os contextos dizem em que situação ele aparece. */
export type Fio = (byte: number, contextos: readonly number[]) => number;

const BITS_DO_INDICE = 18;
/** Uma vaga aprende devagar depois de tantas vezes vista. */
const VISTAS = 30;
const MAXIMO_DE_CONTEXTOS = 8;
const PESO_INICIAL = 28_000;
const TAXA = 32;

const CURVA = [
  1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607,
  3785, 3901, 3975, 4024, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094,
];

/** De confiança (-2047 a 2047) para chance (0 a 4095), pela curva logística. */
function emChance(confianca: number): number {
  if (confianca > 2047) return 4095;
  if (confianca < -2047) return 0;
  const resto = confianca & 127;
  const i = (confianca >> 7) + 16;
  return (CURVA[i]! * (128 - resto) + CURVA[i + 1]! * resto + 64) >> 7;
}

/** O caminho de volta de `emChance`, já calculado para as 4096 chances. */
const EM_CONFIANCA = inverterCurva();
function inverterCurva(): Int16Array {
  const inversa = new Int16Array(4096).fill(2047);
  let proxima = 0;
  for (let confianca = -2047; confianca <= 2047; confianca++) {
    for (const ate = emChance(confianca); proxima <= ate; proxima++) inversa[proxima] = confianca;
  }
  return inversa;
}

/** Junta os palpites de cada contexto, dando mais peso a quem vem acertando. */
function criarPalpiteiro() {
  const chances = new Uint16Array(1 << BITS_DO_INDICE).fill(1 << 15);
  const vistas = new Uint8Array(1 << BITS_DO_INDICE);
  const pesos = new Map<number, Float64Array<ArrayBuffer>>();
  // Isto roda uma vez por bit: laços simples e listas reaproveitadas, para o celular não engasgar.
  const vagas = new Int32Array(MAXIMO_DE_CONTEXTOS);
  const confiancas = new Int32Array(MAXIMO_DE_CONTEXTOS);
  let peso = new Float64Array();
  let quantos = 0;
  let chance = 0;

  return {
    /** Chance de o próximo bit ser 1, de 1 a 4095. */
    adivinhar(contextos: readonly number[], prefixo: number): number {
      quantos = contextos.length;
      let conhecidos = 0;
      for (let i = 0; i < quantos; i++) {
        const vaga = embaralhar(contextos[i]! + i, prefixo) >>> (32 - BITS_DO_INDICE);
        const conhecida = vistas[vaga]! > 0;
        vagas[i] = vaga;
        confiancas[i] = conhecida ? EM_CONFIANCA[chances[vaga]! >> 4]! : 0;
        if (conhecida) conhecidos = i + 1;
      }
      peso = pesosDe(quantos * 16 + conhecidos);
      let soma = 0;
      for (let i = 0; i < quantos; i++) soma += confiancas[i]! * peso[i]!;
      // `| 0` corta a fração.
      chance = emChance((soma / 65_536) | 0) || 1;
      return chance;
    },
    aprender(bit: number) {
      const erro = ((bit << 12) - chance) * TAXA;
      const alvo = bit === 1 ? 65_535 : 0;
      for (let i = 0; i < quantos; i++) {
        const vaga = vagas[i]!;
        const vezes = vistas[vaga]!;
        peso[i]! += ((confiancas[i]! * erro) / 65_536) | 0;
        chances[vaga]! += (((alvo - chances[vaga]!) * 2) / (vezes * 2 + 3)) | 0;
        if (vezes < VISTAS) vistas[vaga] = vezes + 1;
      }
    },
  };

  function pesosDe(grupo: number): Float64Array<ArrayBuffer> {
    const guardados = pesos.get(grupo);
    if (guardados) return guardados;
    const novos = new Float64Array(quantos).fill(PESO_INICIAL);
    pesos.set(grupo, novos);
    return novos;
  }
}

const { imul } = Math;
export function embaralhar(a: number, b: number): number {
  return imul(a ^ imul(b + 1, 0x9e3779b1), 0x85ebca6b) ^ (a >>> 15);
}

/** Percorre os bits de um byte. `codificar` recebe a chance de 1 e o bit, e devolve o que vale. */
function criarFio(codificar: (chance: number, bit: number) => number): Fio {
  const palpiteiro = criarPalpiteiro();
  return (byte, contextos) => {
    let prefixo = 1;
    for (let i = 7; i >= 0; i--) {
      const bit = codificar(palpiteiro.adivinhar(contextos, prefixo), (byte >> i) & 1);
      palpiteiro.aprender(bit);
      prefixo = prefixo * 2 + bit;
    }
    return prefixo & 0xff;
  };
}

/**
 * Codificação aritmética: o arquivo é um ponto dentro de um intervalo, que se estreita a cada bit na
 * proporção da chance dele. O byte da frente sai quando as duas pontas concordam.
 */
function criarIntervalo() {
  let piso = 0;
  let teto = 0xffffffff;
  return {
    dividir: (chance: number) => piso + ((teto - piso) >>> 12) * chance,
    ficar(bit: number, meio: number) {
      if (bit === 1) teto = meio;
      else piso = meio + 1;
    },
    /** O byte já decidido, ou nulo quando ainda há dúvida. */
    soltar(): number | null {
      const byte = piso >>> 24;
      if (byte !== teto >>> 24) return null;
      piso = (piso << 8) >>> 0;
      teto = ((teto << 8) | 0xff) >>> 0;
      return byte;
    },
    /** Um byte que cai dentro do intervalo, seja o que for que se leia depois dele. */
    fechar: () => (piso >>> 24) + 1,
  };
}

/** O que `escrever` passar pelo fio, comprimido. `preparo` já é conhecido dos dois lados. */
export function comprimir(preparo: (fio: Fio) => void, escrever: (fio: Fio) => void): number[] {
  const bytes: number[] = [];
  const intervalo = criarIntervalo();
  let gravando = false;
  const fio = criarFio((chance, bit) => {
    if (!gravando) return bit;
    intervalo.ficar(bit, intervalo.dividir(chance));
    for (let byte = intervalo.soltar(); byte !== null; byte = intervalo.soltar()) bytes.push(byte);
    return bit;
  });
  preparo(fio);
  gravando = true;
  escrever(fio);
  return [...bytes, intervalo.fechar()];
}

/**
 * O caminho de volta. Depois do último byte lê zeros sem fim: quem lê para sozinho, nos limites do que
 * aceita.
 */
export function descomprimir<T>(
  bytes: readonly number[],
  preparo: (fio: Fio) => void,
  ler: (fio: Fio) => T,
): T {
  const intervalo = criarIntervalo();
  let lidos = 4;
  let ponto = bytes.slice(0, 4).reduce((soma, byte, i) => soma + byte * 256 ** (3 - i), 0);
  let lendo = false;
  const fio = criarFio((chance, conhecido) => {
    if (!lendo) return conhecido;
    const meio = intervalo.dividir(chance);
    const bit = ponto <= meio ? 1 : 0;
    intervalo.ficar(bit, meio);
    while (intervalo.soltar() !== null) {
      ponto = ((ponto << 8) | (bytes[lidos] ?? 0)) >>> 0;
      lidos++;
    }
    return bit;
  });
  preparo(fio);
  lendo = true;
  return ler(fio);
}
