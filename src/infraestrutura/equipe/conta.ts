import { isAuthRetryableFetchError } from "@supabase/auth-js";
import type { Conta } from "@/dominio/equipe/equipe";
import type { Falha, Resposta } from "@/dominio/equipe/falhas";
import { limparLinha } from "@/dominio/tatica/textos";
import { enderecoCompleto } from "../aparelho/compartilhar";
import { lerSessao, login } from "./cliente";
import { esquecerCopias } from "./copiasSemLugar";
import { esperarAte } from "./esperarAte";
import { estaSemSinal, irPara } from "./navegador";
import { apagarDaConta } from "./daConta";
import { apagarDaSessao, lerDonoDaSessao } from "./oQueFicaNoAparelho";

const AVISO_DE_SAIDA_EM_MS = 2000;

/** As telas de onde se vai ao Google, e para onde ele devolve. */
export type RotaDeVolta = "/equipe" | "/convite";

/** O que o Google acrescenta ao endereço da volta. */
export type VoltaDoGoogle = {
  code?: string;
  error?: string;
  /** De qual ida é esta volta, com mais de uma aba entrando. */
  sb_flow_id?: string;
};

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
export async function concluirEntrada(volta: VoltaDoGoogle): Promise<Falha | null> {
  const { code, error, sb_flow_id: flowId } = volta;
  if (error !== undefined) return error === "access_denied" ? null : "defeito";
  if (code === undefined) return null;
  try {
    const troca = await login.exchangeCodeForSession(code, { flowId });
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
 * pessoa ficam, e também o que ela mudou na equipe sem ter sido avisada de que se perderia.
 */
export const sair = (rascunhosAvisados: readonly string[] = []): Promise<Resposta<null>> =>
  encerrar(() => apagarDaConta(rascunhosAvisados));

/**
 * O banco não aceitou a sessão de `dono`: ela sai do aparelho para a pessoa entrar de novo, e o que
 * espera por ela fica. A recusa pode chegar tarde, quando outra aba já trocou de conta: a de
 * quem entrou depois não sai. Diz se `dono` ficou sem sessão e ninguém tomou o lugar.
 */
export async function encerrarSessao(dono: string): Promise<boolean> {
  const agora = await lerDonoDaSessao();
  if (agora !== dono) return agora === null;
  await encerrar(async () => {
    // Avisar o servidor leva um tempo, e alguém pode ter entrado nele.
    if ((await lerDonoDaSessao()) === dono) await apagarDaSessao();
  });
  return true;
}

async function encerrar(apagar: () => Promise<void>): Promise<Resposta<null>> {
  // Avisar o servidor pode falhar ou demorar, e não segura a saída. Se a sessão estava sendo renovada,
  // o pacote vê que ela sumiu do aparelho e não a grava de novo.
  const aviso = login.signOut({ scope: "local" }).catch(() => undefined);
  await esperarAte(aviso, AVISO_DE_SAIDA_EM_MS, undefined);
  try {
    await apagar();
    esquecerCopias();
    return { valor: null };
  } catch {
    return { falha: "defeito" };
  }
}
