/** Marcas que invertem a direção do texto: numa frase de fora, embaralham o que está em volta. */
const DIRECAO = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
/** Tudo o que não é letra nem espaço, menos a quebra de linha. */
const CONTROLES = /[^\P{Cc}\n]/gu;
/** Metade de um emoji: sobra quando o campo cheio corta no meio dele, e o banco não a aceita. */
const METADES = /\p{Surrogate}/gu;
/** O que se cola sem ver: espaços, quebras e as marcas que não aparecem na tela. */
const INVISIVEIS = /[\s\u2800\p{Default_Ignorable_Code_Point}]/gu;
/** Uma letra como a pessoa a vê: com os acentos, o tom de pele e os emojis que se juntam nela. */
const LETRA =
  /\p{Regional_Indicator}{2}|[^](?:\u200d[^]|[\p{M}\p{Emoji_Modifier}\u{e0020}-\u{e007f}])*/gu;

/**
 * O texto sem o que mexe na tela, ou vazio se não sobra nada para ver. Mantém as linhas, para os
 * campos que têm mais de uma.
 */
export function limparTexto(texto: string): string {
  const limpo = texto
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(/\t/g, " ")
    .replace(CONTROLES, "")
    .replace(DIRECAO, "");
  return tirarInvisiveis(limpo) && limpo;
}

/** Para os campos de uma linha só. A marca que sai pode deixar espaço sobrando: ele sai depois. */
export function limparLinha(texto: string): string {
  return limparTexto(texto).trim().replace(/\s+/g, " ");
}

export const tirarMetades = (texto: string): string => texto.replace(METADES, "");

export function tirarInvisiveis(texto: string): string {
  return texto.replace(INVISIVEIS, "");
}

/** Corta no limite do campo por letra inteira. A metade de emoji que o campo já tenha deixado sai. */
export function cortarTexto(texto: string, maximo: number): string {
  let cortado = "";
  for (const [letra] of tirarMetades(texto).matchAll(LETRA)) {
    if (cortado.length + letra.length > maximo) break;
    cortado += letra;
  }
  return cortado;
}
