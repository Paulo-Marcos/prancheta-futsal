import type { PostgrestClient } from "@supabase/postgrest-js";
import {
  calcularVencimento,
  type Convite,
  type ConviteVisto,
  type PapelDoConvite,
  type Validade,
} from "@/dominio/equipe/convite";
import { type Equipe } from "@/dominio/equipe/equipe";
import { POSICOES_NA_EQUIPE, type PosicaoNaEquipe } from "@/dominio/equipe/posicao";
import type { OQueTem } from "@/dominio/equipe/exclusao";
import type { Resposta } from "@/dominio/equipe/falhas";
import { PAPEIS } from "@/dominio/equipe/papeis";
import { limparLinha } from "@/dominio/tatica/textos";
import { contar, lerLista, lerTexto, lerUmDe, mudar, pedir } from "./respostas";

const PAPEIS_DO_CONVITE = ["editor", "atleta"] as const satisfies readonly PapelDoConvite[];

// O pacote pede `any` para um banco sem tipos gerados; quem confere cada resposta é `respostas.ts`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Banco = PostgrestClient<any, object, "prancheta">;

/** As equipes de uma pessoa, no banco. Quem pode o quê é ele que decide; aqui só se traduz a resposta. */
export function criarEquipes(banco: Banco) {
  const membro = (equipeId: string, pessoaId: string) => ({
    equipe_id: equipeId,
    pessoa_id: pessoaId,
  });
  const contarDaEquipe = (tabela: string, equipeId: string) =>
    contar(
      banco.from(tabela).select("*", { count: "exact", head: true }).eq("equipe_id", equipeId),
    );
  const excluir = (equipeId: string) =>
    mudar(banco.from("equipe").delete().eq("id", equipeId).select("id"));
  const agora = () => new Date().toISOString();

  return {
    /** Todas, com a gente de cada uma. A permissão do banco já só deixa ver as da pessoa. */
    async ler(pessoaId: string): Promise<Resposta<Equipe[]>> {
      const [equipes, membros, perfis] = await Promise.all([
        pedir(banco.from("equipe").select("id,nome"), lerNomes),
        pedir(banco.from("membro").select("equipe_id,pessoa_id,papel,posicao"), lerMembros),
        pedir(banco.from("perfil").select("id,nome"), lerNomes),
      ]);
      if ("falha" in equipes) return equipes;
      if ("falha" in membros) return membros;
      if ("falha" in perfis) return perfis;
      return { valor: juntar(pessoaId, equipes.valor, membros.valor, perfis.valor) };
    },

    /** Devolve o id da nova. */
    criar: (nome: string) => pedir(banco.rpc("criar_equipe", { p_nome: nome }), lerTexto),

    renomear: (equipeId: string, nome: string) =>
      mudar(banco.from("equipe").update({ nome }).eq("id", equipeId).select("id")),

    /** Só os números. Falta um, não se diz nenhum. */
    async contarOQueTem(equipeId: string): Promise<Resposta<OQueTem>> {
      const [taticas, treinos, pessoas] = await Promise.all([
        contarDaEquipe("tatica", equipeId),
        contarDaEquipe("treino", equipeId),
        contarDaEquipe("membro", equipeId),
      ]);
      if ("falha" in taticas) return taticas;
      if ("falha" in treinos) return treinos;
      if ("falha" in pessoas) return pessoas;
      return {
        valor: { taticas: taticas.valor, treinos: treinos.valor, pessoas: pessoas.valor },
      };
    },

    /** Para todo mundo que está nela, com as táticas e os treinos. */
    excluir,

    /** Quem confirmou achando que estava só não apaga a equipe de quem entrou nesse meio-tempo. */
    async excluirSozinho(equipeId: string): Promise<Resposta<null>> {
      const pessoas = await contarDaEquipe("membro", equipeId);
      if ("falha" in pessoas) return pessoas;
      return pessoas.valor > 1 ? { falha: "nada_mudou" } : excluir(equipeId);
    },

    definirPosicao: (equipeId: string, pessoaId: string, posicao: PosicaoNaEquipe) =>
      mudar(
        banco
          .from("membro")
          .update({ posicao })
          .match(membro(equipeId, pessoaId))
          .select("pessoa_id"),
      ),

    mudarPapel: (equipeId: string, pessoaId: string, papel: PapelDoConvite) =>
      pedir(
        banco.rpc("mudar_papel", { p_equipe: equipeId, p_pessoa: pessoaId, p_papel: papel }),
        lerNada,
      ),

    passarPosse: (equipeId: string, pessoaId: string) =>
      pedir(banco.rpc("transferir_posse", { p_equipe: equipeId, p_novo_dono: pessoaId }), lerNada),

    /** Serve também para a própria pessoa sair. */
    remover: (equipeId: string, pessoaId: string) =>
      mudar(banco.from("membro").delete().match(membro(equipeId, pessoaId)).select("pessoa_id")),

    async convidar(
      equipeId: string,
      papel: PapelDoConvite,
      dias: Validade,
    ): Promise<Resposta<Convite>> {
      const expiraEm = calcularVencimento(Date.now(), dias);
      return pedir(
        banco.rpc("criar_convite", { p_equipe: equipeId, p_papel: papel, p_expira_em: expiraEm }),
        (codigo) => ({ codigo: lerTexto(codigo), papel, expiraEm }),
      );
    },

    /** O banco não diz o id do convite que criou: quem o acha é a hora exata em que ele vence. */
    cancelarConvite: (equipeId: string, { papel, expiraEm }: Convite) =>
      mudar(
        banco
          .from("convite")
          .update({ revogado_em: agora() })
          .match({ equipe_id: equipeId, papel, expira_em: expiraEm })
          .select("id"),
      ),

    /** Quantos links ainda valem, dos papéis que a pessoa pode cancelar. */
    contarConvites: (equipeId: string, papeis: readonly PapelDoConvite[]) =>
      pedir(
        banco
          .from("convite")
          .select("id")
          .eq("equipe_id", equipeId)
          .in("papel", papeis)
          .is("revogado_em", null)
          .gt("expira_em", agora()),
        (linhas) => lerLista(Boolean)(linhas).length,
      ),

    cancelarConvites: (equipeId: string) =>
      mudar(
        banco
          .from("convite")
          .update({ revogado_em: agora() })
          .eq("equipe_id", equipeId)
          .is("revogado_em", null)
          .select("id"),
      ),

    /** Não pede que a pessoa tenha entrado. */
    verConvite: (codigo: string) =>
      pedir(banco.rpc("ver_convite", { p_token: codigo }), (linhas): ConviteVisto => {
        const [visto] = lerLista(lerConviteVisto)(linhas);
        if (!visto) throw new Error("O banco não disse de quem é o convite.");
        return visto;
      }),

    /** Devolve o id da equipe em que a pessoa entrou, ou em que já estava. */
    aceitarConvite: (codigo: string) =>
      pedir(banco.rpc("aceitar_convite", { p_token: codigo }), lerTexto),

    excluirConta: () => pedir(banco.rpc("excluir_conta"), lerNada),
  };
}

const lerNada = () => null;
/** O nome vem de fora, do Google ou de quem criou a equipe: sai dele o que não se vê. */
const lerNome = (valor: unknown) => limparLinha(lerTexto(valor)) || "Sem nome";
const lerNomes = lerLista(({ id, nome }) => ({ id: lerTexto(id), nome: lerNome(nome) }));
const lerMembros = lerLista((linha) => ({
  equipeId: lerTexto(linha.equipe_id),
  pessoaId: lerTexto(linha.pessoa_id),
  papel: lerUmDe(PAPEIS)(linha.papel),
  posicao: linha.posicao === null ? null : lerUmDe(POSICOES_NA_EQUIPE)(linha.posicao),
}));

function lerConviteVisto({ convidou, equipe, papel }: Record<string, unknown>): ConviteVisto {
  return {
    convidou: convidou === null ? null : lerNome(convidou),
    equipe: lerNome(equipe),
    papel: PAPEIS_DO_CONVITE.find((este) => este === papel) ?? null,
  };
}

type Nomeado = ReturnType<typeof lerNomes>[number];

function juntar(
  pessoaId: string,
  equipes: readonly Nomeado[],
  membros: ReturnType<typeof lerMembros>,
  perfis: readonly Nomeado[],
): Equipe[] {
  const nomes = new Map(perfis.map(({ id, nome }) => [id, nome]));
  return equipes
    .flatMap(({ id, nome }): Equipe[] => {
      const daqui = membros.filter(({ equipeId }) => equipeId === id);
      const meuPapel = daqui.find((este) => este.pessoaId === pessoaId)?.papel;
      // Saiu ou foi removida entre um pedido e outro: a equipe não é mais dela.
      if (!meuPapel) return [];
      const gente = daqui.map(({ equipeId: _, ...este }) => ({
        ...este,
        nome: nomes.get(este.pessoaId) ?? "Sem nome",
      }));
      return [{ id, nome, meuPapel, membros: gente }];
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
