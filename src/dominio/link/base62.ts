/**
 * Só letras e números: nenhum aplicativo de mensagem corta o link num deles, nem os usa para negrito
 * ou itálico, como faz com `_`, `*` e `~`.
 */
const LETRAS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/** 32 bytes cabem em 43 letras: 0,8% a mais do que na base 64. */
const BLOCO = { bytes: 32, letras: 43 };
const letrasPara = (bytes: number) => Math.ceil((bytes * BLOCO.letras) / BLOCO.bytes);
const bytesPara = (letras: number) => Math.floor((letras * BLOCO.bytes) / BLOCO.letras);

export function emLetras(bytes: readonly number[]): string {
  return emBlocos(bytes, BLOCO.bytes)
    .map((bloco) => trocarBase(bloco, 256, 62, letrasPara(bloco.length)))
    .flat()
    .map((valor) => LETRAS[valor])
    .join("");
}

/** Quem chama já conferiu que só há letras e números. */
export function emBytes(letras: string): number[] {
  const valores = [...letras].map((letra) => LETRAS.indexOf(letra));
  return emBlocos(valores, BLOCO.letras).flatMap((bloco) =>
    trocarBase(bloco, 62, 256, bytesPara(bloco.length)),
  );
}

/** Um número curto em casas fixas, com zeros à esquerda. */
export function numeroEmLetras(numero: number, casas: number): string {
  let texto = "";
  for (let resto = numero; texto.length < casas; resto = Math.floor(resto / 62)) {
    texto = LETRAS[resto % 62] + texto;
  }
  return texto;
}

export function numeroDasLetras(letras: string): number {
  return [...letras].reduce((numero, letra) => numero * 62 + LETRAS.indexOf(letra), 0);
}

function emBlocos<T>(itens: readonly T[], tamanho: number): T[][] {
  const quantos = Math.ceil(itens.length / tamanho);
  return Array.from({ length: quantos }, (_, i) => itens.slice(i * tamanho, (i + 1) * tamanho));
}

/** Divisões sucessivas, como à mão. */
function trocarBase(digitos: readonly number[], de: number, para: number, casas: number): number[] {
  const novos = new Array<number>(casas).fill(0);
  let numero = digitos;
  for (let casa = casas - 1; casa >= 0; casa--) {
    let resto = 0;
    numero = numero.map((digito) => {
      const parcial = resto * de + digito;
      resto = parcial % para;
      return Math.floor(parcial / para);
    });
    novos[casa] = resto;
  }
  return novos;
}
