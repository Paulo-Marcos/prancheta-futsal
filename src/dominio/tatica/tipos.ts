import { LIMITES } from "./limites";
import { limparLinha } from "./textos";

export type GrupoDeTipos = { nome: string; tipos: readonly string[] };

/**
 * Os tipos que o app já traz, como aparecem na escolha. A lista é aberta: a pessoa cria os que
 * faltarem. Mudar aqui muda o app todo; tática gravada com um tipo que saiu daqui continua com ele.
 */
const GRUPOS_DE_REFERENCIA: readonly GrupoDeTipos[] = [
  { nome: "Com a bola", tipos: ["Rotação", "Movimentação", "Saída de pressão"] },
  { nome: "Sem a bola", tipos: ["Marcação"] },
  { nome: "Transição", tipos: ["Contra-ataque", "Transição defensiva"] },
  { nome: "Bola parada", tipos: ["Bola parada ofensiva", "Bola parada defensiva"] },
  {
    nome: "Número diferente em quadra",
    tipos: [
      "Goleiro-linha",
      "Defesa de goleiro-linha",
      "Superioridade numérica",
      "Inferioridade numérica",
    ],
  },
];
export const TIPOS_DE_REFERENCIA = GRUPOS_DE_REFERENCIA.flatMap(({ tipos }) => tipos);
/** O que vem marcado ao criar uma tática. */
export const TIPO_INICIAL = "Rotação";

export const TAMANHO_DO_TIPO = LIMITES.tipo;

/** Tira espaço sobrando nas pontas e no meio. Do que a pessoa escreve, quem cuida é `limparLinha`. */
export function limparTipo(texto: string): string {
  return texto.trim().replace(/\s+/g, " ");
}

/** O tipo já existente com esse nome, sem ligar para maiúscula, acento ou espaço. */
export function acharTipo(tipos: readonly string[], nome: string): string | undefined {
  const procurado = chaveDoTipo(nome);
  return tipos.find((tipo) => chaveDoTipo(tipo) === procurado);
}

/** Os de referência e, só quando houver, os da pessoa em ordem alfabética. Nenhum se repete. */
export function agruparTipos(daPessoa: readonly string[]): readonly GrupoDeTipos[] {
  const criados: string[] = [];
  // Um tipo antigo pode ter o que não se vê.
  const limpos = daPessoa.map(limparLinha).filter((tipo) => tipo !== "");
  for (const tipo of limpos.sort((a, b) => a.localeCompare(b, "pt-BR"))) {
    if (!acharTipo([...TIPOS_DE_REFERENCIA, ...criados], tipo)) criados.push(tipo);
  }
  if (criados.length === 0) return GRUPOS_DE_REFERENCIA;
  return [...GRUPOS_DE_REFERENCIA, { nome: "Criados pela equipe", tipos: criados }];
}

/** Os tipos sem repetir, na ordem em que a escolha os mostra. */
export function ordenarTipos(usados: readonly string[]): readonly string[] {
  return agruparTipos(usados)
    .flatMap(({ tipos }) => tipos)
    .filter((tipo) => acharTipo(usados, tipo));
}

/** Igual para dois nomes que são o mesmo tipo. */
export function chaveDoTipo(nome: string): string {
  return semAcento(limparLinha(nome));
}

/** Quem escreve no celular raramente digita acento. */
export function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}
