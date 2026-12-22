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
