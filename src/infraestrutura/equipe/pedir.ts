import type { Resposta } from "@/dominio/equipe/falhas";
import type { Conteudo } from "./conteudo";
import { buscarServidor } from "./ligacao";
import type { Servidor } from "./servidor";

/** Faz um pedido ao servidor, depois de buscar o código que fala com ele. */
export async function pedirAoServidor<T>(
  pedir: (servidor: Servidor) => Promise<Resposta<T>>,
): Promise<Resposta<T>> {
  let servidor: Servidor | null;
  try {
    servidor = await buscarServidor();
  } catch {
    return { falha: (await oSiteResponde()) ? "app_mudou" : "sem_internet" };
  }
  if (servidor === null) return { falha: "defeito" };
  return pedir(servidor);
}

/** Pede só como a pessoa que a tela mostra. Se outra aba trocou de conta, nada sai. */
export const pedirComo = <T>(
  pessoaId: string,
  pedir: (conteudo: Conteudo) => Promise<Resposta<T>>,
): Promise<Resposta<T>> => pedirAoServidor((servidor) => pedir(servidor.conteudoDe(pessoaId)));

const PRAZO_EM_MS = 4000;

/** Com o site no ar, o código que não chegou saiu dele: há versão nova. O sw.js só responde a GET. */
async function oSiteResponde(): Promise<boolean> {
  try {
    const { ok } = await fetch(`${process.env.EXPO_BASE_URL ?? ""}/`, {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(PRAZO_EM_MS),
    });
    return ok;
  } catch {
    return false;
  }
}
