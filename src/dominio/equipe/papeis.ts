export const PAPEIS = ["dono", "editor", "atleta"] as const;
export type Papel = (typeof PAPEIS)[number];

export type Acao =
  | "verEquipe"
  | "marcarEstudo"
  | "verQuemEstudou"
  | "editarConteudo"
  | "definirPosicao"
  | "convidarAtleta"
  | "convidarEditor"
  | "gerirMembros"
  | "excluirEquipe";

const TODOS: readonly Papel[] = PAPEIS;
const TECNICOS: readonly Papel[] = ["dono", "editor"];
const SO_DONO: readonly Papel[] = ["dono"];

/**
 * Quem pode o quê. A tela usa para não oferecer o que vai ser negado; quem
 * nega de verdade é o banco (RLS), com a mesma tabela testada lá.
 */
const PERMITIDOS: Record<Acao, readonly Papel[]> = {
  verEquipe: TODOS,
  marcarEstudo: TODOS,
  verQuemEstudou: TECNICOS,
  editarConteudo: TECNICOS,
  definirPosicao: TECNICOS,
  convidarAtleta: TECNICOS,
  convidarEditor: SO_DONO,
  gerirMembros: SO_DONO,
  excluirEquipe: SO_DONO,
};

export function pode(papel: Papel, acao: Acao): boolean {
  return PERMITIDOS[acao].includes(papel);
}
