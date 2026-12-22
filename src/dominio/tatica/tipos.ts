/**
 * Os tipos que o app já traz. A lista é aberta: a pessoa cria os que faltarem. Mudar aqui muda as
 * fichas e o filtro; tática gravada com um tipo que saiu daqui continua com ele.
 */
export const TIPOS_DE_REFERENCIA: readonly string[] = [
  "Bola parada",
  "Rotação",
  "Movimento",
  "Saída de pressão",
  "Defesa",
  "Goleiro-linha",
];
/** O que vem marcado ao criar uma tática. */
export const TIPO_INICIAL = "Rotação";

export const TAMANHO_DO_TIPO = 40;

/** Tira espaço sobrando nas pontas e no meio. */
export function limparTipo(texto: string): string {
  return texto.trim().replace(/\s+/g, " ");
}

/** O tipo já existente com esse nome, sem ligar para maiúscula, acento ou espaço. */
export function acharTipo(tipos: readonly string[], nome: string): string | undefined {
  const procurado = chaveDoTipo(nome);
  return tipos.find((tipo) => chaveDoTipo(tipo) === procurado);
}

/** Os de referência primeiro, depois os da pessoa em ordem alfabética, sem repetir. */
export function juntarTipos(daPessoa: readonly string[]): readonly string[] {
  const juntos = [...TIPOS_DE_REFERENCIA];
  for (const tipo of [...daPessoa].sort((a, b) => a.localeCompare(b, "pt-BR"))) {
    if (!acharTipo(juntos, tipo)) juntos.push(tipo);
  }
  return juntos;
}

/** Igual para dois nomes que são o mesmo tipo. */
export function chaveDoTipo(nome: string): string {
  return semAcento(limparTipo(nome));
}

/** Quem escreve no celular raramente digita acento. */
export function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
