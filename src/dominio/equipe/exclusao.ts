import { limparLinha } from "../tatica/textos";
import { semAcento } from "../tatica/tipos";

/** O que se perde com a equipe. Vem contado do banco. */
export type OQueTem = { taticas: number; treinos: number; pessoas: number };

/** Quem escreve no celular não acerta acento nem maiúscula: vale o mesmo nome escrito de outro jeito. */
export function repeteONome(nome: string, escrito: string): boolean {
  const limpo = limparLinha(escrito);
  return limpo !== "" && semAcento(limpo) === semAcento(limparLinha(nome));
}
