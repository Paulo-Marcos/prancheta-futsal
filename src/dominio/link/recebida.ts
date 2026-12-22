import { limparTatica } from "../tatica/limparTatica";
import type { Tatica } from "../tatica/tatica";
import { cortarTexto } from "../tatica/textos";
import { idDeOrigem, percorrerTatica } from "./formato";

export type JaTenho = { id: string; igual: boolean };

const TAMANHO_DO_NOME = 60;
const COPIA = " (cópia)";

/** Procura a recebida entre as que a pessoa vê na lista. Nulo se ela ainda não tem nenhuma versão. */
export function procurarRecebida(recebida: Tatica, daLista: readonly Tatica[]): JaTenho | null {
  // Ao compartilhar, a dela foi limpa: é assim que ela volta.
  const limpas = daLista.map(limparTatica);
  const versoes = limpas.filter((tatica) => idDeOrigem(tatica) === recebida.id);
  const copia = { ...recebida, nome: nomearCopia(recebida.nome) };
  const igual =
    limpas.find((tatica) => mesmoConteudo(tatica, recebida)) ??
    versoes.find((tatica) => mesmoConteudo(tatica, copia));
  if (igual) return { id: igual.id, igual: true };
  return versoes[0] ? { id: versoes[0].id, igual: false } : null;
}

/** A recebida vira da pessoa, com id novo: um link nunca escreve por cima do que ela já tem. */
export function adotarRecebida(recebida: Tatica, id: string, comoCopia: boolean): Tatica {
  const nome = comoCopia ? nomearCopia(recebida.nome) : recebida.nome;
  return { ...recebida, id, origem: recebida.id, nome };
}

function nomearCopia(nome: string): string {
  return cortarTexto(nome, TAMANHO_DO_NOME - COPIA.length).trimEnd() + COPIA;
}

/** São iguais quando o link das duas diria a mesma coisa. */
function mesmoConteudo(a: Tatica, b: Tatica): boolean {
  if (a.nome !== b.nome || a.variantes.length !== b.variantes.length) return false;
  return resumir(a) === resumir(b);
}

function resumir(tatica: Tatica): string {
  const bytes: number[] = [];
  try {
    percorrerTatica(
      (byte) => {
        bytes.push(byte);
        return byte;
      },
      { ...tatica, id: "", origem: undefined },
    );
  } catch {
    // Grande demais para um link: não há de ser a que chegou por um.
    return tatica.id;
  }
  return bytes.join();
}
