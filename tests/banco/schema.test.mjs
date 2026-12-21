// Guarda contra esquecimento: tabela ou função nova sem proteção reprova aqui, antes de
// alguém lembrar de escrever o teste dela.
import assert from "node:assert/strict";
import { prepararBanco } from "./apoio/banco.mjs";

const { testar } = prepararBanco();

testar("toda tabela tem RLS ligada e pelo menos uma política", async (c) => {
  const tabelas = await c.admin(
    `select c.relname as tabela, c.relrowsecurity as rls,
            exists (select from pg_policy p where p.polrelid = c.oid) as politica
     from pg_class c where c.relnamespace = 'prancheta'::regnamespace and c.relkind = 'r'`,
  );
  assert.ok(tabelas.length > 0);
  assert.deepEqual(
    tabelas.filter((t) => !t.rls || !t.politica),
    [],
  );
});

testar("quem não entrou não tem nada, nem o uso do schema", async (c) => {
  const [{ schema }] = await c.admin(
    "select has_schema_privilege('anon', 'prancheta', 'usage') as schema",
  );
  assert.equal(schema, false);
  const concedidas = await c.admin(
    `select relname from pg_class where relnamespace = 'prancheta'::regnamespace
       and relkind in ('r', 'v', 'm')
       and has_any_column_privilege('anon', oid, 'select, insert, update, references')
     union all
     select proname from pg_proc where pronamespace = 'prancheta'::regnamespace
       and has_function_privilege('anon', oid, 'execute')`,
  );
  assert.deepEqual(concedidas, []);
});

testar("função interna não se chama pela API", async (c) => {
  const internas = await c.admin(
    `select proname from pg_proc where pronamespace = 'prancheta'::regnamespace
       and not has_function_privilege('authenticated', oid, 'execute') order by proname`,
  );
  assert.deepEqual(
    internas.map((f) => f.proname),
    ["criar_perfil", "exigir_dono", "resumir_token", "revogar_convites"],
  );
});

testar("toda função fixa o search_path", async (c) => {
  const soltas = await c.admin(
    `select proname from pg_proc where pronamespace = 'prancheta'::regnamespace
       and not coalesce('search_path=""' = any (proconfig), false)`,
  );
  assert.deepEqual(soltas, []);
});

testar("ninguém pode truncar nem criar gatilho nas tabelas", async (c) => {
  const demais = await c.admin(
    `select relname from pg_class where relnamespace = 'prancheta'::regnamespace
       and relkind = 'r' and has_table_privilege('authenticated', oid, 'truncate, trigger')`,
  );
  assert.deepEqual(demais, []);
});
