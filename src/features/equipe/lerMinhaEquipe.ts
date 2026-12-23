import { buscarPacote } from "@/compartilhado/lugar/pacote";
import type { Conta, Equipe } from "@/dominio/equipe/equipe";
import type { Falha } from "@/dominio/equipe/falhas";
import { banco, bancoDe } from "@/infraestrutura/equipe/cliente";
import { concluirEntrada, lerConta, type VoltaDoGoogle } from "@/infraestrutura/equipe/conta";
import { criarEquipes } from "@/infraestrutura/equipe/equipes";
import { lerGravacoes } from "@/infraestrutura/equipe/gravacoes";
import { lerMinhas } from "@/infraestrutura/equipe/minhas";
import {
  lerDonoDaSessao,
  lerEscolhida,
  lerQuemSai,
} from "@/infraestrutura/equipe/oQueFicaNoAparelho";
import { cair } from "./cair";

type Equipes = ReturnType<typeof criarEquipes>;

/** Em nome de quem estiver dentro, ou de ninguém: um convite se vê antes de entrar. O resto é `equipesDe`. */
export const equipesNoBanco: Pick<Equipes, "verConvite"> = criarEquipes(banco);

/**
 * Pede só como a conta que a tela mostra: se outra aba trocou de conta, a nova não se apaga nem entra
 * numa equipe no lugar dela. Quem confere é o cliente, na mesma leitura da sessão em que assina.
 */
export const equipesDe = (pessoaId: string): Equipes => criarEquipes(bancoDe(pessoaId));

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

/** Quantas trocas de conta em outra aba uma leitura acompanha antes de pedir para tentar de novo. */
const TROCAS = 3;

async function ler(falhaAoEntrar: Falha | null, trocas = 0): Promise<Situacao> {
  if (trocas > TROCAS) return { estado: "nao abriu", falha: "defeito" };
  const conta = await lerConta();
  if ("falha" in conta) return { estado: "nao abriu", falha: conta.falha };
  if (conta.valor === null) return semEntrada(falhaAoEntrar, trocas);
  const { pessoaId } = conta.valor;
  const antes = lerGravacoes();
  const equipes = await equipesDe(pessoaId).ler(pessoaId);
  const { guardarMinhas } = await buscarPacote();
  // Outra pessoa entrou, ou esta saiu: vale quem está dentro agora, e nada se guarda do que se leu.
  const lerDeNovo = () => ler(falhaAoEntrar, trocas + 1);
  const mudou = (await lerDonoDaSessao()) !== pessoaId;
  if (mudou || ("falha" in equipes && equipes.falha === "outra_conta")) return lerDeNovo();
  if ("valor" in equipes) {
    // O que se leu é de antes do que a pessoa acabou de mudar. Não é troca de conta: não conta como uma.
    if (lerGravacoes() !== antes) return ler(falhaAoEntrar, trocas);
    await guardarMinhas({ pessoaId, equipes: equipes.valor });
    return {
      estado: "dentro",
      conta: conta.valor,
      equipes: equipes.valor,
      escolhida: await lerEscolhida(),
    };
  }
  if (equipes.falha !== "entre_de_novo") return { estado: "nao abriu", falha: equipes.falha };
  if (!(await cair(pessoaId))) return lerDeNovo();
  return { estado: "fora", falha: "entre_de_novo" };
}

/** Quem tinha equipe e não tem mais entrada não saiu porque quis: o que ela fez precisa ficar. */
async function semEntrada(falhaAoEntrar: Falha | null, trocas: number): Promise<Situacao> {
  const minhas = await lerMinhas();
  if (minhas === null) return { estado: "fora", falha: falhaAoEntrar };
  const quis = (await lerQuemSai()) === minhas.pessoaId;
  if (await cair(minhas.pessoaId)) {
    return { estado: "fora", falha: falhaAoEntrar ?? (quis ? null : "entre_de_novo") };
  }
  // Alguém pode ter acabado de entrar em outra aba. Se continua sem ninguém, é o que a tela diz.
  if (trocas < TROCAS) return ler(falhaAoEntrar, trocas + 1);
  return { estado: "fora", falha: falhaAoEntrar };
}
