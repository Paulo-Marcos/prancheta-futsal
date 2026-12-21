import type { Filtro } from "@/dominio/tatica/tatica";

type Mensagem = { titulo: string; texto: string; saida: string; filtro: Filtro };

/** O que dizer quando nada aparece, e o filtro mais largo que se oferece no lugar. */
export function explicarBuscaVazia({ busca, tipo }: Filtro): Mensagem {
  const palavra = busca.trim() && ` com “${busca.trim()}”`;
  if (tipo === null) {
    return {
      titulo: `Nada${palavra}`,
      texto: "Mude a palavra ou veja a lista toda.",
      saida: "Ver todas",
      filtro: { busca: "", tipo },
    };
  }
  return {
    titulo: `Nada em ${tipo}${palavra}`,
    texto: palavra ? "Procure em todos os tipos ou mude a palavra." : "Procure em todos os tipos.",
    saida: "Procurar em todas",
    filtro: { busca, tipo: null },
  };
}
