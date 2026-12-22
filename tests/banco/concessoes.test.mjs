// O que o README manda rodar no painel para conferir e consertar as concessões, e o que segura
// a equipe se alguém seguir a ajuda do Supabase e der todas elas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exigirRecusa, prepararBanco } from "./apoio/banco.mjs";
import { novaTatica, porTatica, porTreino } from "./apoio/conteudo.mjs";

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

testar("com todas as concessões dadas por engano, ninguém ganha poder na equipe", async (c) => {
  await c.dono.pedir("select prancheta.criar_convite($1, 'atleta', now() + interval '1 day')", [
    c.azul.id,
  ]);
  const { treino } = await porTreino(c.azul);
  const tatica = await porTatica(c.azul);
  await c.editor.pedir(
    "insert into prancheta.video (equipe_id, tatica_id, url) values ($1, $2, 'https://exemplo.test/v')",
    [c.azul.id, tatica],
  );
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
    "passar o vídeo para outra tática": [
      "update video set tatica_id = $2 where equipe_id = $1",
      [azul.id, novaTatica().id],
    ],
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
    for (const tabela of ["equipe", "membro", "convite", "tatica", "treino", "video"]) {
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
