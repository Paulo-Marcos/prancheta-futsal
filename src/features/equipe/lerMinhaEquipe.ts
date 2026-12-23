import { buscarPacote } from "@/compartilhado/lugar/pacote";
import type { Conta, Equipe } from "@/dominio/equipe/equipe";
import type { Falha, Resposta } from "@/dominio/equipe/falhas";
import { banco } from "@/infraestrutura/equipe/cliente";
import { concluirEntrada, lerConta, type VoltaDoGoogle } from "@/infraestrutura/equipe/conta";
import { criarEquipes } from "@/infraestrutura/equipe/equipes";
import { lerMinhas } from "@/infraestrutura/equipe/minhas";
import { lerDonoDaSessao, lerEscolhida } from "@/infraestrutura/equipe/oQueFicaNoAparelho";
import { cair } from "./cair";

export const equipesNoBanco = criarEquipes(banco);

/**
 * Pede só como a conta que a tela mostra: se outra aba trocou de conta, a nova não se apaga nem entra
 * numa equipe no lugar dela.
 */
export async function pedirComo<T>(
  pessoaId: string,
  pedir: () => Promise<Resposta<T>>,
): Promise<Resposta<T>> {
  const agora = await lerConta();
  if ("falha" in agora) return agora;
  if (agora.valor === null) return { falha: "entre_de_novo" };
  return agora.valor.pessoaId === pessoaId ? pedir() : { falha: "nada_mudou" };
}

export type Situacao =
  /** Ninguém entrou neste aparelho. A falha, se há, é a de entrar. */
  | { estado: "fora"; falha: Falha | null }
  | { estado: "nao abriu"; falha: Falha }
  | { estado: "dentro"; conta: Conta; equipes: readonly Equipe[]; escolhida: string | null };

/** Lê quem entrou e as equipes, depois de terminar a entrada que o Google começou. */
export function criarLeitura(volta: VoltaDoGoogle): () => Promise<Situacao> {
  let entrada: Promise<Falha | null> | undefined;
  let ultima: Situacao | null = null;

  return async () => {
    // Uma vez só, por mais que se releia: o código do Google não serve duas vezes.
    entrada ??= concluirEntrada(volta);
    const lida = await ler(await entrada);
    // Sem sinal, o que já está na tela continua: é o que a pessoa tem. Menos se outra aba trocou de
    // conta: a equipe de uma não aparece para a outra.
    const semSinal = lida.estado === "nao abriu" && lida.falha === "sem_internet";
    if (semSinal && ultima?.estado === "dentro") {
      if (ultima.conta.pessoaId === (await lerDonoDaSessao())) return ultima;
    }
    ultima = lida;
    return lida;
  };
}

async function ler(falhaAoEntrar: Falha | null): Promise<Situacao> {
  const conta = await lerConta();
  if ("falha" in conta) return { estado: "nao abriu", falha: conta.falha };
  if (conta.valor === null) return semEntrada(falhaAoEntrar);
  const equipes = await equipesNoBanco.ler(conta.valor.pessoaId);
  if ("valor" in equipes) {
    const { guardarMinhas } = await buscarPacote();
    await guardarMinhas({ pessoaId: conta.valor.pessoaId, equipes: equipes.valor });
    return {
      estado: "dentro",
      conta: conta.valor,
      equipes: equipes.valor,
      escolhida: await lerEscolhida(),
    };
  }
  if (equipes.falha !== "entre_de_novo") return { estado: "nao abriu", falha: equipes.falha };
  // Outra aba trocou de conta enquanto o banco respondia: vale a que ficou.
  if (!(await cair(conta.valor.pessoaId))) return ler(falhaAoEntrar);
  return { estado: "fora", falha: "entre_de_novo" };
}

/** Quem tinha equipe e não tem mais entrada não saiu porque quis: o que ela fez precisa ficar. */
async function semEntrada(falhaAoEntrar: Falha | null): Promise<Situacao> {
  const minhas = await lerMinhas();
  if (minhas === null) return { estado: "fora", falha: falhaAoEntrar };
  if (!(await cair(minhas.pessoaId))) return ler(falhaAoEntrar);
  return { estado: "fora", falha: falhaAoEntrar ?? "entre_de_novo" };
}
