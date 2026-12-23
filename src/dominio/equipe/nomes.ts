import type { Papel } from "./papeis";

// Separado de `equipe.ts` porque também serve à lista de táticas: aquilo que só a tela da equipe usa não
// pode ir junto na abertura do app.

/** Como a pessoa lê o papel. Na tela, quem é dono da equipe é o técnico. */
export const NOME_DO_PAPEL: Record<Papel, string> = {
  dono: "Técnico",
  editor: "Editor",
  atleta: "Atleta",
};

/** Só o primeiro nome, para falar com a pessoa. */
export const primeiroNome = (nome: string): string => nome.trim().split(/\s+/)[0] ?? "";

/** "Leões", "Leões e Vila", "Leões, Vila e Sub-20". */
export function enumerar(nomes: readonly string[]): string {
  if (nomes.length < 2) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes.at(-1)}`;
}
