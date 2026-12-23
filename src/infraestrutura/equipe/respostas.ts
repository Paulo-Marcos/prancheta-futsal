import { CODIGOS_DO_BANCO, type Falha, type Resposta } from "@/dominio/equipe/falhas";

type Erro = { message: string; code?: string };
type Pedido = PromiseLike<{ data: unknown; error: Erro | null; status: number }>;

/** Espera o banco, traduz a recusa e confere o que veio. `ler` falha se a resposta não serve. */
export async function pedir<T>(pedido: Pedido, ler: (dados: unknown) => T): Promise<Resposta<T>> {
  try {
    const { data, error, status } = await pedido;
    return error ? { falha: traduzir(error, status) } : { valor: ler(data) };
  } catch {
    return { falha: "defeito" };
  }
}

/** Gravar direto na tabela o que não se pode não dá erro: volta sem nenhuma linha. */
export async function mudar(pedido: Pedido): Promise<Resposta<null>> {
  const resposta = await pedir(pedido, lerLista(Boolean));
  if ("falha" in resposta) return resposta;
  return resposta.valor.length > 0 ? { valor: null } : { falha: "nada_mudou" };
}

type Contagem = PromiseLike<{ count: number | null; error: Erro | null; status: number }>;

/** Quantas linhas há, sem trazer nenhuma. Sem o número na resposta é defeito, e não zero. */
export const contar = (pedido: Contagem): Promise<Resposta<number>> =>
  pedir(
    pedido.then(({ count, error, status }) => ({ data: count, error, status })),
    (total) => {
      if (typeof total !== "number") throw new Error("O banco não disse quantas são.");
      return total;
    },
  );

/** A chave de quem chamou não está mais no banco: a conta foi excluída em outro aparelho. */
const PESSOA_NAO_EXISTE = "23503";
const PERMISSAO_NEGADA = "42501";

/** O pedido que nem chega a sair, com a cara de uma recusa do banco. */
export const recusar = (falha: "outra_conta" | "entre_de_novo"): Response =>
  new Response(JSON.stringify({ message: falha }), {
    status: falha === "entre_de_novo" ? 401 : 409,
  });

function traduzir({ message, code }: Erro, status: number): Falha {
  if (status === 0) return "sem_internet";
  if (status === 401 || code === PESSOA_NAO_EXISTE) return "entre_de_novo";
  if (message === "outra_conta") return message;
  const conhecido = CODIGOS_DO_BANCO.find((codigo) => codigo === message);
  return conhecido ?? (code === PERMISSAO_NEGADA ? "sem_permissao" : "defeito");
}

export function lerTexto(valor: unknown): string {
  if (typeof valor !== "string") throw new Error("O banco não mandou um texto.");
  return valor;
}

export function lerUmDe<T extends string>(opcoes: readonly T[]) {
  return (valor: unknown): T => {
    const opcao = opcoes.find((esta) => esta === valor);
    if (opcao === undefined) throw new Error("O banco mandou um valor que o app não conhece.");
    return opcao;
  };
}

type Linha = Record<string, unknown>;

/** De uma função do banco que devolve uma linha só, e que chega como lista. */
export const lerUmaLinha =
  <T>(lerLinha: (linha: Linha) => T) =>
  (valor: unknown): T => {
    const [linha] = lerLista(lerLinha)(valor);
    if (linha === undefined) throw new Error("O banco não mandou nenhuma linha.");
    return linha;
  };

export function lerLista<T>(lerLinha: (linha: Linha) => T) {
  return (valor: unknown): T[] => {
    if (!Array.isArray(valor)) throw new Error("O banco não mandou uma lista.");
    return valor.map((linha) => lerLinha(Object(linha) as Linha));
  };
}
