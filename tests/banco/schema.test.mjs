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
      "abrir_edicao",
      "bola_valida",
      "criar_perfil",
      "desenho_valido",
      "exigir_convite_aberto",
      "exigir_dono",
      "exigir_vaga_de_dono",
      "limitar_anexos",
      "lista_cabe",
      "passo_valido",
      "ponto_valido",
      "resumir_token",
      "revogar_convites",
      "segurar_tatica_usada",
      "so_muda",
    ],
  );
});

// Estas passam por cima da RLS. Uma a mais na lista é uma porta a mais: só entra com teste por ator.
testar("só estas funções rodam com a permissão do dono do banco", async (c) => {
  const definer = await c.admin(
    `select proname from pg_proc where pronamespace = 'prancheta'::regnamespace and prosecdef
     order by proname`,
  );
  assert.deepEqual(
    definer.map(({ proname }) => proname),
    [
      "aceitar_convite",
      "apagar_tatica",
      "criar_convite",
      "criar_equipe",
      "criar_perfil",
      "excluir_conta",
      "exigir_dono",
      "gravar_tatica",
      "gravar_treino",
      "limitar_anexos",
      "meu_papel",
      "mudar_papel",
      "revogar_convites",
      "segurar_tatica_usada",
      "transferir_posse",
      "ver_convite",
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
// Tática e treino não têm nada além do arquivar: gravar é por função, que confere a revisão.
const COLUNAS_GRAVAVEIS = {
  audio: { insert: ["equipe_id", "tatica_id", "caminho", "duracao_segundos"], update: [] },
  convite: { insert: [], update: ["revogado_em"] },
  equipe: { insert: [], update: ["nome"] },
  estudo: { insert: ["equipe_id", "tatica_id", "pessoa_id"], update: [] },
  item_treino: { insert: [], update: [] },
  membro: { insert: [], update: ["posicao"] },
  perfil: { insert: [], update: [] },
  tatica: { insert: [], update: ["arquivada_em"] },
  treino: { insert: [], update: [] },
  variante: { insert: [], update: [] },
  video: { insert: ["equipe_id", "tatica_id", "url"], update: ["url"] },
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

testar("o app só apaga direto o que não tem função para apagar", async (c) => {
  const tabelas = await c.admin(
    `select relname from pg_class where relnamespace = 'prancheta'::regnamespace
       and relkind = 'r' and has_table_privilege('authenticated', oid, 'delete') order by relname`,
  );
  assert.deepEqual(
    tabelas.map(({ relname }) => relname),
    ["audio", "equipe", "estudo", "membro", "video"],
  );
});
