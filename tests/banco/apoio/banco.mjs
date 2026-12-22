// Postgres em memória com as migrações reais, para testar permissão como quem usa.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { montarCena } from "./cena.mjs";

const PREAMBULO = new URL("./preambulo.sql", import.meta.url);
const MIGRACOES = new URL("../../../supabase/migrations/", import.meta.url);

/** Quem tenta cada ação. "estranho" é o dono de outra equipe: poder ele tem, só não aqui. */
export const ATORES = ["dono", "editor", "atleta", "estranho", "anonimo"];

const PERMISSAO_NEGADA = "42501";

/** O preâmbulo e as migrações, em ordem, por quem souber rodar SQL. */
export async function aplicarTudo(rodar) {
  await rodar(readFileSync(PREAMBULO, "utf8"));
  await rodar("set role migrador");
  for (const arquivo of readdirSync(MIGRACOES).sort()) {
    await rodar(readFileSync(new URL(arquivo, MIGRACOES), "utf8"));
  }
  await rodar("reset role");
}

async function criarBanco() {
  const pg = new PGlite();
  await aplicarTudo((sql) => pg.exec(sql));
  return pg;
}

/**
 * Um pedido do app: papel e sessão valem só para ele, e um erro desfaz só ele. É o que a
 * API do Supabase faz ao abrir uma transação por requisição.
 */
async function pedir(pg, papel, pessoa, sql, parametros = []) {
  await pg.exec("savepoint pedido");
  try {
    const sessao = pessoa ? JSON.stringify({ sub: pessoa, role: papel }) : "";
    await pg.query("select set_config('request.jwt.claims', $1, true)", [sessao]);
    await pg.exec(`set local role ${papel}`);
    const resultado = await pg.query(sql, parametros);
    await pg.exec("set local role none; set local request.jwt.claims = ''; release pedido");
    return { linhas: resultado.rows, afetadas: resultado.affectedRows || resultado.rows.length };
  } catch (erro) {
    await pg.exec("rollback to pedido; release pedido");
    throw erro;
  }
}

function criarSessoes(pg) {
  return {
    como: (pessoa) => ({
      pedir: (sql, parametros) => pedir(pg, "authenticated", pessoa, sql, parametros),
    }),
    anonimo: { pedir: (sql, parametros) => pedir(pg, "anon", null, sql, parametros) },
    /** Fora das permissões: monta o cenário e confere o que ficou gravado. */
    admin: async (sql, parametros) => (await pg.query(sql, parametros)).rows,
    /** O que o dono do projeto cola no painel: vários comandos, como quem criou o schema. */
    noPainel: async (sql) => {
      await pg.exec("set local role migrador");
      const resultados = await pg.exec(sql);
      await pg.exec("set local role none");
      return resultados.at(-1).rows;
    },
  };
}

/** Um banco por arquivo de teste; cada teste roda numa transação que é desfeita. */
export function prepararBanco() {
  let pg;
  let cena;
  before(async () => {
    pg = await criarBanco();
    await pg.exec("begin");
    cena = await montarCena(criarSessoes(pg));
    await pg.exec("commit");
  });
  after(() => pg.close());

  function testar(nome, corpo) {
    test(nome, async () => {
      await pg.exec("begin");
      try {
        await corpo(cena);
      } finally {
        await pg.exec("rollback");
      }
    });
  }

  /**
   * O mesmo comando, por todos os atores. O permitido prova que o comando funciona; sem
   * isso, a recusa dos outros poderia ser só um comando errado.
   */
  function testarPorAtor(nome, permitidos, montarPedido) {
    for (const ator of ATORES) {
      const pode = permitidos.includes(ator);
      testar(`${nome}: ${ator} ${pode ? "pode" : "não pode"}`, async (c) => {
        const [sql, parametros] = await montarPedido(c);
        if (pode) {
          assert.ok((await c[ator].pedir(sql, parametros)).afetadas > 0, "não teve efeito");
        } else {
          await exigirRecusa(c[ator].pedir(sql, parametros));
        }
      });
    }
  }

  return { testar, testarPorAtor };
}

/** Recusa por permissão é erro 42501 ou nenhum efeito: a RLS esconde a linha em vez de reclamar. */
export async function exigirRecusa(pedido) {
  let afetadas;
  try {
    ({ afetadas } = await pedido);
  } catch (erro) {
    assert.equal(erro.code, PERMISSAO_NEGADA, `recusou por outro motivo: ${erro.message}`);
    return;
  }
  assert.equal(afetadas, 0, "o pedido deveria ter sido recusado");
}

/** Falha com o código que a tela traduz, ou com o nome da restrição que segurou. */
export async function exigirErro(pedido, trecho) {
  await assert.rejects(pedido, (erro) => {
    assert.ok(erro.message.includes(trecho), `esperava "${trecho}", veio "${erro.message}"`);
    return true;
  });
}
