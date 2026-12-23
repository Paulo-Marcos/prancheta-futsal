import type { Resposta } from "@/dominio/equipe/falhas";
import { buscarServidor } from "./ligacao";
import type { Servidor } from "./servidor";

/** Faz um pedido ao servidor. O código dele que não chega é a internet que falta. */
export async function pedirAoServidor<T>(
  pedir: (servidor: Servidor) => Promise<Resposta<T>>,
): Promise<Resposta<T>> {
  let servidor: Servidor | null;
  try {
    servidor = await buscarServidor();
  } catch {
    return { falha: "sem_internet" };
  }
  if (servidor === null) return { falha: "defeito" };
  return pedir(servidor);
}

/**
 * Pede só como a pessoa que a tela mostra. Se outra aba trocou de conta, nada sai: o que uma fez não vai
 * para a equipe em nome da outra.
 */
export async function pedirComo<T>(
  pessoaId: string,
  pedir: (servidor: Servidor) => Promise<Resposta<T>>,
): Promise<Resposta<T> | { falha: "outra_conta" }> {
  let ehOutra = false;
  const resposta = await pedirAoServidor(async (servidor): Promise<Resposta<T>> => {
    const agora = await servidor.lerConta();
    if ("falha" in agora) return agora;
    ehOutra = agora.valor !== null && agora.valor.pessoaId !== pessoaId;
    if (ehOutra || agora.valor === null) return { falha: "entre_de_novo" };
    return pedir(servidor);
  });
  return ehOutra ? { falha: "outra_conta" } : resposta;
}
