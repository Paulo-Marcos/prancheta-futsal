import type { Resposta } from "@/dominio/equipe/falhas";
import type { Servidor } from "./servidor";

/**
 * O caminho até o servidor. O código que fala com ele é pesado e só chega depois da primeira tela: quem
 * sabe buscá-lo é o app, que liga os dois aqui ao abrir.
 */
let buscar: (() => Promise<Servidor>) | null = null;

export function ligarServidor(como: typeof buscar): void {
  buscar = como;
}

/** Faz um pedido ao servidor. O código dele que não chega é a internet que falta. */
export async function pedirAoServidor<T>(
  pedir: (servidor: Servidor) => Promise<Resposta<T>>,
): Promise<Resposta<T>> {
  if (buscar === null) return { falha: "defeito" };
  let servidor: Servidor;
  try {
    servidor = await buscar();
  } catch {
    return { falha: "sem_internet" };
  }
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
