/** Marcas que invertem a direção do texto: numa frase de fora, embaralham o que está em volta. */
const DIRECAO = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
/** Tudo o que não é letra nem espaço, menos a quebra de linha. */
const CONTROLES = /[^\P{Cc}\n]/gu;
/** Ocupam lugar no nome e não aparecem na tela. */
const INVISIVEIS = /[\s\u2800\p{Default_Ignorable_Code_Point}]/gu;
/** Uma letra como a pessoa a vê: com os acentos, o tom de pele e os emojis que se juntam nela. */
const LETRA =
  /\p{Regional_Indicator}{2}|[^](?:\u200d[^]|[\p{M}\p{Emoji_Modifier}\u{e0020}-\u{e007f}])*/gu;

/** O texto de fora sem o que mexe na tela. Mantém as linhas, para os campos que têm mais de uma. */
export function limparTexto(texto: string): string {
  return texto
    .replace(/\r\n?|[\u2028\u2029]/g, "\n")
    .replace(/\t/g, " ")
    .replace(CONTROLES, "")
    .replace(DIRECAO, "");
}

/** Para os campos de uma linha só. */
export function limparLinha(texto: string): string {
  return limparTexto(texto).replace(/\s*\n\s*/g, " ");
}

export function ehVisivel(texto: string): boolean {
  return texto.replace(INVISIVEIS, "") !== "";
}

/** Corta no limite do campo sem deixar meio emoji no fim. */
export function cortarTexto(texto: string, maximo: number): string {
  let cortado = "";
  for (const [letra] of texto.matchAll(LETRA)) {
    if (cortado.length + letra.length > maximo) break;
    cortado += letra;
  }
  return cortado;
}
