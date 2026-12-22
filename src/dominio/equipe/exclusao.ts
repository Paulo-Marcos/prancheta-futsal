import { limparLinha } from "../tatica/textos";
import { semAcento } from "../tatica/tipos";

/** O que se perde com a equipe. Vem contado do banco. */
export type OQueTem = { taticas: number; treinos: number; pessoas: number };

/** Quem escreve no celular não acerta acento nem maiúscula: vale o mesmo nome escrito de outro jeito. */
export function repeteONome(nome: string, escrito: string): boolean {
  const limpo = limparLinha(escrito);
  return limpo !== "" && igualar(limpo) === igualar(limparLinha(nome));
}

/** O teclado do celular troca aspas e traços sozinho, e a pessoa nem vê a diferença. */
const igualar = (texto: string) =>
  semAcento(
    texto
      .replace(/[\u2018\u2019\u201a\u201b\u2032\u00b4`]/g, "'")
      .replace(/[\u201c-\u201f\u2033\u00ab\u00bb]/g, '"')
      .replace(/[\u2010-\u2015\u2212]/g, "-"),
  );
