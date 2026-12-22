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

testar("quem não entrou só pode ver o convite que recebeu", async (c) => {
  const concedidas = await c.admin(
    `select relname from pg_class where relnamespace = 'prancheta'::regnamespace
       and relkind in ('r', 'v', 'm')
       and has_any_column_privilege('anon', oid, 'select, insert, update, references')
     union all
     select proname from pg_proc where pronamespace = 'prancheta'::regnamespace
       and has_function_privilege('anon', oid, 'execute')`,
  );
  assert.deepEqual(concedidas, [{ relname: "ver_convite" }]);
  const [{ criar }] = await c.admin(
    "select has_schema_privilege('anon', 'prancheta', 'create') as criar",
  );
  assert.equal(criar, false);
});

testar("função interna não se chama pela API", async (c) => {
  const internas = await c.admin(
    `select proname from pg_proc where pronamespace = 'prancheta'::regnamespace
       and not has_function_privilege('authenticated', oid, 'execute') order by proname`,
  );
  assert.deepEqual(
    internas.map((f) => f.proname),
    [
      "criar_perfil",
      "exigir_convite_aberto",
      "exigir_dono",
      "resumir_token",
      "revogar_convites",
    ],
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

// Lista exata: conceder uma coluna a mais reprova aqui. As que ligam a linha à equipe ou à
// tática ficam fora de UPDATE, senão a linha iria para onde a pessoa não pode escrever.
const COLUNAS_GRAVAVEIS = {
  audio: { insert: ["tatica_id", "caminho", "duracao_segundos"], update: [] },
  convite: { insert: [], update: ["revogado_em"] },
  equipe: { insert: [], update: ["nome"] },
  estudo: { insert: ["tatica_id", "pessoa_id", "equipe_id"], update: [] },
  item_treino: {
    insert: ["treino_id", "equipe_id", "ordem", "minutos", "tatica_id", "atividade"],
    update: ["ordem", "minutos", "tatica_id", "atividade"],
  },
  membro: { insert: [], update: ["posicao"] },
  perfil: { insert: [], update: [] },
  tatica: {
    insert: ["equipe_id", "nome", "tipo", "sistema", "texto"],
    update: ["nome", "tipo", "sistema", "texto", "arquivada_em"],
  },
  treino: {
    insert: ["equipe_id", "inicio", "duracao_minutos", "local", "objetivo"],
    update: ["inicio", "duracao_minutos", "local", "objetivo"],
  },
  variante: {
    insert: ["tatica_id", "nome", "quando_usar", "ordem", "desenho"],
    update: ["nome", "quando_usar", "ordem", "desenho"],
  },
  video: { insert: ["tatica_id", "url"], update: ["url"] },
};

testar("o app grava exatamente as colunas previstas", async (c) => {
  const concedidas = await c.admin(
    `select c.relname as tabela,
            coalesce(array_agg(a.attname::text order by a.attnum)
              filter (where has_column_privilege('authenticated', c.oid, a.attnum, 'insert')),
              '{}') as insert,
            coalesce(array_agg(a.attname::text order by a.attnum)
              filter (where has_column_privilege('authenticated', c.oid, a.attnum, 'update')),
              '{}') as update
     from pg_class c join pg_attribute a on a.attrelid = c.oid
     where c.relnamespace = 'prancheta'::regnamespace and c.relkind = 'r'
       and a.attnum > 0 and not a.attisdropped
     group by c.relname`,
  );
  assert.deepEqual(
    Object.fromEntries(concedidas.map(({ tabela, ...colunas }) => [tabela, colunas])),
    COLUNAS_GRAVAVEIS,
  );
});
