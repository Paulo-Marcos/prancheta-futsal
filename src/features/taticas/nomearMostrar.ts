import { tipoMostrado, type Mostrar, type Situacao } from "@/dominio/tatica/lista";

const NOME: Record<Situacao, string> = {
  todas: "Todas",
  "falta estudar": "Falta estudar",
  estudadas: "Já estudei",
  arquivadas: "Arquivadas",
};

/** Como a escolha aparece no painel e na etiqueta. */
export function nomearMostrar(mostrar: Mostrar): string {
  return tipoMostrado(mostrar) ?? NOME[mostrar as Situacao];
}
