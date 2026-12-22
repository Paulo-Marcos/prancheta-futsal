import { isAuthRetryableFetchError } from "@supabase/auth-js";
import type { Conta } from "@/dominio/equipe/equipe";
import type { Falha, Resposta } from "@/dominio/equipe/falhas";
import { limparLinha } from "@/dominio/tatica/textos";
import { enderecoCompleto } from "../aparelho/compartilhar";
import { lerSessao, login } from "./cliente";
import { esperarAte } from "./esperarAte";
import { estaSemSinal, irPara } from "./navegador";
import { apagarDaConta } from "./oQueFicaNoAparelho";

const AVISO_DE_SAIDA_EM_MS = 2000;

/** As telas de onde se vai ao Google, e para onde ele devolve. */
export type RotaDeVolta = "/equipe" | "/convite";

/** O que o Google acrescenta ao endereço da volta. */
export type VoltaDoGoogle = { code?: string; error?: string };

/** Troca o app pela página do Google. Só devolve algo se não conseguiu ir. */
export async function entrarComGoogle(volta: RotaDeVolta): Promise<Falha | null> {
  if (estaSemSinal()) return "sem_internet";
  try {
    const { data, error } = await login.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: enderecoCompleto(volta),
        skipBrowserRedirect: true,
        // Quem saiu para entrar com outra conta precisa poder escolher qual.
        queryParams: { prompt: "select_account" },
      },
    });
    if (error || !data.url) return "defeito";
    irPara(data.url);
    return null;
  } catch {
    return "defeito";
  }
}

/** Termina o que o Google começou. Desistir lá não é falha: a pessoa só volta para onde estava. */
export async function concluirEntrada({ code, error }: VoltaDoGoogle): Promise<Falha | null> {
  if (error !== undefined) return error === "access_denied" ? null : "defeito";
  if (code === undefined) return null;
  try {
    const troca = await login.exchangeCodeForSession(code);
    if (!troca.error) return null;
    return isAuthRetryableFetchError(troca.error) ? "sem_internet" : "defeito";
  } catch {
    return "defeito";
  }
}

/** Quem entrou neste aparelho, ou nulo. */
export async function lerConta(): Promise<Resposta<Conta | null>> {
  try {
    const sessao = await lerSessao();
    if (sessao === "sem rede") return { falha: "sem_internet" };
    if (!sessao) return { valor: null };
    const { id, email = "", user_metadata: dados } = sessao.user;
    const nome: unknown = dados.full_name ?? dados.name;
    return {
      valor: { pessoaId: id, email, nome: typeof nome === "string" ? limparLinha(nome) : "" },
    };
  } catch {
    return { falha: "defeito" };
  }
}

/**
 * Tira do aparelho tudo o que é da conta, com ou sem internet. As táticas, os treinos e as marcas da
 * pessoa ficam.
 */
export async function sair(): Promise<Resposta<null>> {
  // Avisar o servidor pode falhar ou demorar, e não segura a saída. Se a sessão estava sendo renovada,
  // o pacote vê que ela sumiu do aparelho e não a grava de novo.
  const aviso = login.signOut({ scope: "local" }).catch(() => undefined);
  await esperarAte(aviso, AVISO_DE_SAIDA_EM_MS, undefined);
  try {
    await apagarDaConta();
    return { valor: null };
  } catch {
    return { falha: "defeito" };
  }
}
