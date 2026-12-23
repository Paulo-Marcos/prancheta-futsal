import type { Resposta } from "@/dominio/equipe/falhas";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Treino } from "@/dominio/treino/treino";
import type { Copia, Estudo, Linha, LinhaDeTatica } from "./copia";
import type { Banco } from "./equipes";
import { lerLista, lerTexto, mudar, pedir } from "./respostas";

/** As táticas, os treinos e os estudos de uma equipe, no banco. */
export function criarConteudo(banco: Banco) {
  return {
    /** Tudo o que a pessoa pode ver, de uma vez. */
    async ler(equipeId: string): Promise<Resposta<Copia>> {
      const [taticas, treinos, estudos] = await Promise.all([
        pedirTudo(
          () => banco.rpc("ler_taticas", { p_equipe: equipeId }, CONTANDO),
          lerLinhaDeTatica,
        ),
        pedirTudo(
          () => banco.rpc("ler_treinos", { p_equipe: equipeId }, CONTANDO),
          lerLinhaDeTreino,
        ),
        pedirTudo(
          () =>
            banco
              .from("estudo")
              .select("tatica_id,pessoa_id", CONTANDO)
              .eq("equipe_id", equipeId)
              .order("tatica_id")
              .order("pessoa_id"),
          lerEstudo,
        ),
      ]);
      if ("falha" in taticas) return taticas;
      if ("falha" in treinos) return treinos;
      if ("falha" in estudos) return estudos;
      return { valor: { taticas: taticas.valor, treinos: treinos.valor, estudos: estudos.valor } };
    },

    /** Devolve a revisão nova. `revisao` é a de onde a edição partiu, nula se a tática é nova. */
    gravarTatica: (equipeId: string, tatica: Tatica, revisao: string | null) =>
      pedir(
        banco.rpc("gravar_tatica", { p_equipe: equipeId, p_tatica: tatica, p_revisao: revisao }),
        lerTexto,
      ),

    gravarTreino: (equipeId: string, treino: Treino, revisao: string | null) =>
      pedir(
        banco.rpc("gravar_treino", { p_equipe: equipeId, p_treino: treino, p_revisao: revisao }),
        lerTexto,
      ),

    arquivar: (equipeId: string, taticaId: string, arquivada: boolean) =>
      mudar(
        banco
          .from("tatica")
          .update({ arquivada_em: arquivada ? new Date().toISOString() : null })
          .eq("equipe_id", equipeId)
          .eq("id", taticaId)
          .select("id"),
      ),

    apagarTatica: (equipeId: string, taticaId: string, revisao: string) =>
      pedir(
        banco.rpc("apagar_tatica", { p_equipe: equipeId, p_id: taticaId, p_revisao: revisao }),
        () => null,
      ),

    /** Repetir dá no mesmo. A tática que não existe mais também conta como feito: não há o que marcar. */
    async marcarEstudo(
      equipeId: string,
      { taticaId, pessoaId }: Estudo,
      marcado: boolean,
    ): Promise<Resposta<null>> {
      const estudos = banco.from("estudo");
      if (!marcado) {
        return pedir(
          estudos
            .delete()
            .eq("equipe_id", equipeId)
            .eq("tatica_id", taticaId)
            .eq("pessoa_id", pessoaId)
            .select("tatica_id"),
          () => null,
        );
      }
      const marca = { equipe_id: equipeId, tatica_id: taticaId };
      return pedir(
        estudos.insert(marca).then(({ data, error, status }) => {
          const feito = error !== null && JA_ESTAVA_OU_NAO_HA.includes(error.code);
          return { data, error: feito ? null : error, status };
        }),
        () => null,
      );
    },
  };
}

export type Conteudo = ReturnType<typeof criarConteudo>;

const CONTANDO = { count: "exact" } as const;
const POR_PEDIDO = 1000;

type Pagina = PromiseLike<{
  data: unknown;
  count: number | null;
  error: { message: string; code?: string } | null;
  status: number;
}>;

/**
 * A API devolve até mil linhas por vez, sem avisar que cortou. A contagem diz se faltou alguma: sem
 * isto, um treino sumiria da lista e a conta de quem estudou sairia errada.
 */
async function pedirTudo<T>(
  montar: () => { range: (de: number, ate: number) => Pagina },
  ler: (linha: Bruta) => T,
): Promise<Resposta<T[]>> {
  const tudo: T[] = [];
  while (true) {
    const de = tudo.length;
    const lida = await pedir(
      montar()
        .range(de, de + POR_PEDIDO - 1)
        .then(({ data, count, error, status }) => ({ data: { data, count }, error, status })),
      (pagina) => {
        const { data, count } = pagina as { data: unknown; count: unknown };
        if (typeof count !== "number") throw new Error("O banco não disse quantas são.");
        return { linhas: lerLista(ler)(data), total: count };
      },
    );
    if ("falha" in lida) return lida;
    tudo.push(...lida.valor.linhas);
    if (tudo.length >= lida.valor.total || lida.valor.linhas.length === 0) {
      return { valor: tudo };
    }
  }
}

/** Marca repetida, e tática que alguém apagou. */
const JA_ESTAVA_OU_NAO_HA = ["23505", "23503"];

type Bruta = Record<string, unknown>;

/** Sem id não há como abrir nem mostrar: é defeito da resposta, e não uma tática danificada. */
function lerLinha(documento: unknown, revisao: unknown, em: unknown, por: unknown): Linha {
  return {
    id: lerTexto((documento as Bruta | null)?.id),
    documento,
    revisao: lerTexto(revisao),
    mudouEm: lerTexto(em),
    mudouPor: por === null ? null : lerTexto(por),
  };
}

const lerLinhaDeTatica = (linha: Bruta): LinhaDeTatica => ({
  ...lerLinha(linha.tatica, linha.revisao, linha.mudada_em, linha.mudada_por),
  arquivada: linha.arquivada_em !== null,
});
const lerLinhaDeTreino = (linha: Bruta): Linha =>
  lerLinha(linha.treino, linha.revisao, linha.mudado_em, linha.mudado_por);
const lerEstudo = (linha: Bruta): Estudo => ({
  taticaId: lerTexto(linha.tatica_id),
  pessoaId: lerTexto(linha.pessoa_id),
});
