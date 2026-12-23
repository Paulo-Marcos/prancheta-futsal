import type { Servidor } from "./servidor";

/**
 * O caminho até o servidor. O código que fala com ele é pesado e só chega depois da primeira tela: quem
 * sabe buscá-lo é o app, que liga os dois aqui ao abrir.
 */
let buscar: (() => Promise<Servidor>) | null = null;

export function ligarServidor(como: typeof buscar): void {
  buscar = como;
}

/** Nulo no app que saiu sem o endereço do banco. */
export const buscarServidor = () => buscar?.() ?? null;
