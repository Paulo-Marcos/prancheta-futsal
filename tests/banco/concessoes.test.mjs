// O que o README manda rodar no painel para conferir e consertar as proteções, e o que segura
// a equipe se alguém seguir a ajuda do Supabase e der todas elas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exigirRecusa, prepararBanco } from "./apoio/banco.mjs";
import { porTreino } from "./apoio/conteudo.mjs";

const { testar } = prepararBanco();

const ler = (arquivo) =>
  readFileSync(new URL(`../../supabase/conferencia/${arquivo}`, import.meta.url), "utf8");
const CONFERIR = ler("conferir.sql");
const CONSERTAR = ler("consertar.sql");

/** Como está na página "Using Custom Schemas" do Supabase. */
const AJUDA_DO_SUPABASE = `
  grant usage on schema prancheta to anon, authenticated, service_role;
  grant all on all tables in schema prancheta to anon, authenticated, service_role;
  grant all on all routines in schema prancheta to anon, authenticated, service_role;
  grant all on all sequences in schema prancheta to anon, authenticated, service_role;
  alter default privileges in schema prancheta
    grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema prancheta
    grant all on routines to anon, authenticated, service_role;
  alter default privileges in schema prancheta
    grant all on sequences to anon, authenticated, service_role;`;

testar("a conferência não acusa nada no banco como as migrações o deixam", async (c) => {
  assert.deepEqual(await c.noPainel(CONFERIR), []);
});

testar("a conferência acusa o que sobra e o que falta, e o conserto resolve", async (c) => {
  const estragos = {
    "a ajuda do Supabase": AJUDA_DO_SUPABASE,
    "uma coluna a mais": "grant update (papel) on prancheta.membro to authenticated",
    "uma função aberta a todos": "grant execute on function prancheta.criar_equipe to public",
    "uma concessão a menos": "revoke select on prancheta.treino from authenticated",
    "uma função a menos": "revoke execute on function prancheta.ver_convite from anon",
    "o schema fechado": "revoke usage on schema prancheta from anon",
    "tabela sem RLS": "alter table prancheta.membro disable row level security",
    "tabela nova sem RLS": "create table prancheta.solta (id integer)",
    "gatilho desligado": "alter table prancheta.membro disable trigger so_muda_posicao",
    "todos os gatilhos desligados": "alter table prancheta.tatica disable trigger user",
    "gatilho que só vale em réplica":
      "alter table prancheta.membro enable replica trigger um_dono_por_equipe",
    "leitura com a permissão do dono do banco":
      "alter function prancheta.montar_tatica security definer",
    "função que perdeu a permissão do dono do banco":
      "alter function prancheta.gravar_treino security invoker",
    "só para o que vier": `alter default privileges in schema prancheta
      grant select on tables to anon`,
  };
  for (const [caso, estrago] of Object.entries(estragos)) {
    await c.noPainel(estrago);
    assert.notDeepEqual(await c.noPainel(CONFERIR), [], caso);
    await c.noPainel(CONSERTAR);
    assert.deepEqual(await c.noPainel(CONFERIR), [], caso);
  }
});

testar("o que o conserto não alcança, a conferência diz como resolver", async (c) => {
  const [{ definicao }] = await c.admin(
    `select pg_get_triggerdef(oid) as definicao from pg_trigger
     where tgname = 'rebaixar_revoga_convites'`,
  );
  const politica = `create policy "membro vê os membros" on prancheta.membro
    for select to authenticated using (prancheta.meu_papel(equipe_id) is not null)`;
  const RECRIAR = /^rode de novo o trecho que cria isto/;
  const casos = {
    "política a mais": [
      `create policy "todos veem" on prancheta.membro for select using (true)`,
      [["sobrando", "política", /^rode: drop policy "todos veem" on prancheta.membro;$/]],
    ],
    "política a menos": [
      `drop policy "membro vê os membros" on prancheta.membro`,
      [["faltando", "política", RECRIAR, politica]],
    ],
    "política aberta a outro papel": [
      `alter policy "membro vê os membros" on prancheta.membro to anon`,
      [
        ["sobrando", "política", /^rode: drop policy /],
        ["faltando", "política", RECRIAR, politica],
      ],
    ],
    "gatilho apagado": [
      "drop trigger rebaixar_revoga_convites on prancheta.membro",
      [["faltando", "gatilho", RECRIAR, definicao]],
    ],
    "gatilho a mais": [
      `create trigger outro after insert on prancheta.membro
       for each row execute function prancheta.so_muda('papel')`,
      [["sobrando", "gatilho", /^rode: drop trigger outro on prancheta.membro;$/]],
    ],
  };
  for (const [caso, [estrago, esperado]] of Object.entries(casos)) {
    await c.noPainel(estrago);
    await c.noPainel(CONSERTAR);
    const linhas = await c.noPainel(CONFERIR);
    assert.deepEqual(
      linhas.map(({ problema, tipo }) => [problema, tipo]),
      esperado.map(([problema, tipo]) => [problema, tipo]),
      caso,
    );
    for (const [i, { como_resolver: resolver }] of linhas.entries()) {
      const [, , instrucao, trecho] = esperado[i];
      assert.match(resolver, instrucao, caso);
      await c.noPainel(trecho ?? resolver.replace("rode: ", ""));
    }
    assert.deepEqual(await c.noPainel(CONFERIR), [], `${caso}: resolvido`);
  }
});

testar("o gatilho do login desligado também é acusado", async (c) => {
  await c.admin("alter table auth.users disable trigger prancheta_criar_perfil");
  await c.noPainel(CONSERTAR);
  const linhas = await c.noPainel(CONFERIR);
  assert.deepEqual(
    linhas.map(({ tipo, item }) => [tipo, item]),
    [["gatilho desligado", "prancheta_criar_perfil"]],
  );
  assert.match(linhas[0].como_resolver, /^consertar.sql não alcança esta tabela/);
});

testar("com todas as concessões dadas por engano, ninguém ganha poder na equipe", async (c) => {
  await c.dono.pedir("select prancheta.criar_convite($1, 'atleta', now() + interval '1 day')", [
    c.azul.id,
  ]);
  const { treino } = await porTreino(c.azul);
  await c.noPainel(AJUDA_DO_SUPABASE);

  const { azul, verde, editor, atleta } = c;
  const ataques = {
    "promover-se a dono": [`update membro set papel = 'dono' where pessoa_id = $1`, [editor.id]],
    "promover um colega": [`update membro set papel = 'editor' where pessoa_id = $1`, [atleta.id]],
    "levar alguém para outra equipe": [
      "update membro set equipe_id = $2 where pessoa_id = $1",
      [atleta.id, verde.id],
    ],
    "pôr gente": [
      "insert into membro (equipe_id, pessoa_id, papel) values ($1, $2, 'editor')",
      [azul.id, verde.dono.id],
    ],
    "virar o link de atleta em link de editor": [
      "update convite set papel = 'editor', revogado_em = now() where equipe_id = $1",
      [azul.id],
    ],
    "esticar o convite": [
      `update convite set expira_em = now() + interval '9 years', revogado_em = now()
       where equipe_id = $1`,
      [azul.id],
    ],
    "criar convite por fora": [
      `insert into convite (equipe_id, papel, token_hash, expira_em)
       values ($1, 'editor', sha256('a'), now() + interval '1 day')`,
      [azul.id],
    ],
    "mudar a tática sem revisão": [
      "update tatica set nome = 'Outro' where equipe_id = $1",
      [azul.id],
    ],
    "mudar a variante": ["update variante set nome = 'Outro' where equipe_id = $1", [azul.id]],
    "apagar a tática sem revisão": ["delete from tatica where equipe_id = $1", [azul.id]],
    "mudar o treino": ["update treino set foco = 'Outro' where id = $1", [treino.id]],
    "mudar o roteiro": ["update item_treino set minutos = 1 where equipe_id = $1", [azul.id]],
    "mudar o nome de um colega": ["update perfil set nome = 'X' where id = $1", [atleta.id]],
    "renomear a equipe": ["update equipe set nome = 'X' where id = $1", [azul.id]],
  };
  const atores = { editor, atleta, estranho: c.estranho, anonimo: c.anonimo };
  for (const [ataque, [sql, parametros]] of Object.entries(ataques)) {
    const comSchema = sql.replace(/^(update|insert into|delete from) /, "$1 prancheta.");
    for (const [ator, pessoa] of Object.entries(atores)) {
      try {
        await exigirRecusa(pessoa.pedir(comSchema, parametros));
      } catch (erro) {
        assert.fail(`${ataque}, por ${ator}: ${erro.message}`);
      }
    }
  }
  await exigirRecusa(
    c.dono.pedir("update prancheta.equipe set id = gen_random_uuid() where id = $1", [azul.id]),
  );

  // O que cada um não via continua fora da vista.
  for (const pessoa of [c.estranho, c.anonimo]) {
    for (const tabela of ["equipe", "membro", "convite", "tatica", "treino"]) {
      const coluna = tabela === "equipe" ? "id" : "equipe_id";
      await exigirRecusa(
        pessoa.pedir(`select from prancheta.${tabela} where ${coluna} = $1`, [azul.id]),
      );
    }
  }
  // E o que cada um podia continua podendo.
  await editor.pedir("update prancheta.membro set posicao = 'P' where pessoa_id = $1", [atleta.id]);
  await c.dono.pedir("update prancheta.equipe set nome = 'Nova' where id = $1", [azul.id]);
});
