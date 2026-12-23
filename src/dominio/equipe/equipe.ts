import { PAPEIS, pode, type Papel } from "./papeis";
import type { PosicaoNaEquipe } from "./posicao";

export { enumerar, NOME_DO_PAPEL, primeiroNome } from "./nomes";

/** Contando o dono. O mesmo limite do banco, que é quem o garante. */
export const PESSOAS_MAXIMAS = 50;
export const TAMANHO_DO_NOME_DA_EQUIPE = 80;

export type Membro = {
  pessoaId: string;
  nome: string;
  papel: Papel;
  posicao: PosicaoNaEquipe | null;
};

export type Equipe = {
  id: string;
  nome: string;
  /** O papel de quem está usando o app. */
  meuPapel: Papel;
  membros: readonly Membro[];
};

/** Quem está usando o app. O e-mail só aparece para a própria pessoa. */
export type Conta = { pessoaId: string; nome: string; email: string };

/** Quem manda primeiro; dentro do papel, pelo nome. */
export function ordenarMembros(membros: readonly Membro[]): Membro[] {
  return [...membros].sort(
    (a, b) =>
      PAPEIS.indexOf(a.papel) - PAPEIS.indexOf(b.papel) || a.nome.localeCompare(b.nome, "pt-BR"),
  );
}

export type AcaoSobreMembro = "definirPosicao" | "mudarPapel" | "passarPosse" | "remover";

/** O que quem está usando o app pode fazer com alguém da equipe, ele mesmo inclusive. */
export function acoesSobre(meuPapel: Papel, ehVoce: boolean): readonly AcaoSobreMembro[] {
  const acoes: AcaoSobreMembro[] = [];
  if (pode(meuPapel, "definirPosicao")) acoes.push("definirPosicao");
  // Quem é dono não se rebaixa nem se remove: passa a posse e sai.
  if (pode(meuPapel, "gerirMembros") && !ehVoce) acoes.push("mudarPapel", "passarPosse", "remover");
  return acoes;
}

/** O que impede a pessoa de deixar a equipe, se algo impede. */
export function impedimentoDeSair({
  meuPapel,
  membros,
}: Equipe): "passe a posse" | "sozinho" | null {
  if (meuPapel !== "dono") return null;
  return membros.length > 1 ? "passe a posse" : "sozinho";
}

/** O que acontece com cada equipe de quem exclui a conta. */
export function preverExclusao(equipes: readonly Equipe[]) {
  return {
    /** Com mais gente e a pessoa como dona: nada se exclui antes de passar a posse. */
    seguram: equipes.filter((equipe) => impedimentoDeSair(equipe) === "passe a posse"),
    /** Só ela está lá: vão junto com a conta. */
    vaoJunto: equipes.filter((equipe) => impedimentoDeSair(equipe) === "sozinho"),
  };
}
