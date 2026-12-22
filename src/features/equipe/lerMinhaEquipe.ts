import type { Conta, Equipe } from "@/dominio/equipe/equipe";
import type { Falha, Resposta } from "@/dominio/equipe/falhas";
import { banco } from "@/infraestrutura/equipe/cliente";
import {
  concluirEntrada,
  encerrarSessao,
  lerConta,
  type VoltaDoGoogle,
} from "@/infraestrutura/equipe/conta";
import { criarEquipes } from "@/infraestrutura/equipe/equipes";
import { lerDonoDaSessao, lerEscolhida } from "@/infraestrutura/equipe/oQueFicaNoAparelho";

export const equipesNoBanco = criarEquipes(banco);

/** Só a conta que a pessoa confirmou: se outra aba trocou de conta, a nova não se apaga no lugar dela. */
export async function excluirContaDe(pessoaId: string): Promise<Resposta<null>> {
  const agora = await lerConta();
  if ("falha" in agora) return agora;
  if (agora.valor?.pessoaId !== pessoaId) return { falha: "nada_mudou" };
  return equipesNoBanco.excluirConta();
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
  if (conta.valor === null) return { estado: "fora", falha: falhaAoEntrar };
  const equipes = await equipesNoBanco.ler(conta.valor.pessoaId);
  if ("valor" in equipes) {
    return {
      estado: "dentro",
      conta: conta.valor,
      equipes: equipes.valor,
      escolhida: await lerEscolhida(),
    };
  }
  if (equipes.falha !== "entre_de_novo") return { estado: "nao abriu", falha: equipes.falha };
  await encerrarSessao();
  return { estado: "fora", falha: "entre_de_novo" };
}
