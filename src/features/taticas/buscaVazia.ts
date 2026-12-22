import type { NomeDeIcone } from "@/compartilhado/controles/Icone";
import { tipoMostrado, type Procura } from "@/dominio/tatica/lista";
import { nomearMostrar } from "./nomearMostrar";

type Mensagem = {
  icone: NomeDeIcone;
  titulo: string;
  texto: string;
  saida: string;
  procura: Procura;
};

const TODAS: Procura = { busca: "", mostrar: "todas" };

/** O que dizer quando nada aparece, e a procura mais larga que se oferece no lugar. */
export function explicarBuscaVazia(
  { busca, mostrar }: Procura,
  todasArquivadas: boolean,
): Mensagem {
  const palavra = busca.trim() && ` com “${busca.trim()}”`;
  if (todasArquivadas && mostrar !== "arquivadas") {
    return {
      icone: "arquivar",
      titulo: "Todas estão arquivadas",
      texto: "Para trazer uma de volta, abra a tática e toque em Desarquivar, nas Opções.",
      saida: "Mostrar arquivadas",
      procura: { busca: "", mostrar: "arquivadas" },
    };
  }
  if (mostrar === "todas") {
    return {
      icone: "busca",
      titulo: `Nada${palavra}`,
      texto: "Mude a palavra ou veja a lista toda.",
      saida: "Ver todas",
      procura: TODAS,
    };
  }
  if (!palavra && mostrar === "falta estudar") {
    return {
      icone: "certo",
      titulo: "Você já estudou todas",
      texto: "Quando entrar uma tática nova, ela aparece aqui.",
      saida: "Mostrar todas",
      procura: TODAS,
    };
  }
  if (!palavra && mostrar === "estudadas") {
    return {
      icone: "certo",
      titulo: "Nenhuma marcada ainda",
      texto: "Abra uma tática e ligue “Já estudei” em Opções.",
      saida: "Mostrar todas",
      procura: TODAS,
    };
  }
  const ondeMais = tipoMostrado(mostrar) === null ? "todas as táticas" : "todos os tipos";
  return {
    icone: "busca",
    titulo: `Nada em ${nomearMostrar(mostrar)}${palavra}`,
    texto: palavra ? `Procure em ${ondeMais} ou mude a palavra.` : `Procure em ${ondeMais}.`,
    saida: "Procurar em todas",
    procura: { busca, mostrar: "todas" },
  };
}
