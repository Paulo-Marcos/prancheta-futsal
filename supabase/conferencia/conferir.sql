-- Mostra o que está diferente do combinado no schema prancheta: permissões, proteção por linha
-- (RLS), políticas, gatilhos e funções que rodam com a permissão do dono do banco.
-- Nenhuma linha: está certo. Cada linha diz, em como_resolver, o que fazer.
--
-- Não vê o conteúdo de uma política, de um gatilho ou de uma função que alguém tenha reescrito
-- com o mesmo nome.
with concedido (dono, objeto, permissao, quem) as (
  select n.nspowner, 'o schema', a.privilege_type, a.grantee
  from pg_namespace n, aclexplode(n.nspacl) a
  where n.nspname = 'prancheta'
  union all
  select c.relowner, c.relname, a.privilege_type, a.grantee
  from pg_class c, aclexplode(c.relacl) a
  where c.relnamespace = 'prancheta'::regnamespace
  union all
  select c.relowner, c.relname, a.privilege_type || ' ' || t.attname, a.grantee
  from pg_class c join pg_attribute t on t.attrelid = c.oid, aclexplode(t.attacl) a
  where c.relnamespace = 'prancheta'::regnamespace
  union all
  select p.proowner, p.proname, a.privilege_type, a.grantee
  from pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
  where p.pronamespace = 'prancheta'::regnamespace
  union all
  select d.defaclrole, 'o que for criado depois', a.privilege_type, a.grantee
  from pg_default_acl d, aclexplode(d.defaclacl) a
  where d.defaclnamespace = 'prancheta'::regnamespace
),
encontrado (tipo, objeto, item, quem) as (
  select 'permissão', objeto::text, permissao::text,
    case quem when 0 then 'public' else pg_get_userbyid(quem)::text end
  from concedido where quem <> dono
  union all
  -- Estes dois nunca estão no combinado: aparecer já é o problema.
  select 'RLS desligada', relname, 'as políticas da tabela não valem', ''
  from pg_class
  where relnamespace = 'prancheta'::regnamespace and relkind in ('r', 'p') and not relrowsecurity
  union all
  select 'gatilho desligado', tgrelid::regclass::text, tgname, ''
  from pg_trigger
  where not tgisinternal and tgenabled not in ('O', 'A') and (
    tgrelid in (select oid from pg_class where relnamespace = 'prancheta'::regnamespace)
    or tgname = 'prancheta_criar_perfil'
  )
  union all
  select 'gatilho', tgrelid::regclass::text, tgname, ''
  from pg_trigger
  where not tgisinternal and (
    tgrelid in (select oid from pg_class where relnamespace = 'prancheta'::regnamespace)
    or tgname = 'prancheta_criar_perfil'
  )
  union all
  select 'política', tablename, policyname,
    concat_ws(' ', lower(cmd), array_to_string(roles, ', '), nullif(permissive, 'PERMISSIVE'))
  from pg_policies where schemaname = 'prancheta'
  union all
  select 'security definer', proname, 'roda com a permissão do dono do banco', ''
  from pg_proc where pronamespace = 'prancheta'::regnamespace and prosecdef
),
combinado (tipo, objeto, item, quem) as (
  select 'permissão', o.objeto, btrim(p.permissao, E' \n'), o.quem
  from (values
    ('anon', 'o schema', 'USAGE'),
    ('anon', 'ver_convite', 'EXECUTE'),
    ('authenticated', 'o schema', 'USAGE'),
    ('authenticated', 'convite',
      'SELECT id, SELECT equipe_id, SELECT papel, SELECT expira_em, SELECT revogado_em,
       SELECT criado_por, UPDATE revogado_em'),
    ('authenticated', 'equipe', 'DELETE, SELECT, UPDATE nome'),
    ('authenticated', 'estudo',
      'DELETE, SELECT, INSERT equipe_id, INSERT tatica_id, INSERT pessoa_id'),
    ('authenticated', 'item_treino', 'SELECT'),
    ('authenticated', 'membro', 'DELETE, SELECT, UPDATE posicao'),
    ('authenticated', 'perfil', 'SELECT'),
    ('authenticated', 'tatica', 'SELECT, UPDATE arquivada_em'),
    ('authenticated', 'treino', 'SELECT'),
    ('authenticated', 'variante', 'SELECT'),
    ('authenticated', 'aceitar_convite', 'EXECUTE'),
    ('authenticated', 'apagar_tatica', 'EXECUTE'),
    ('authenticated', 'capa_valida', 'EXECUTE'),
    ('authenticated', 'criar_convite', 'EXECUTE'),
    ('authenticated', 'criar_equipe', 'EXECUTE'),
    ('authenticated', 'excluir_conta', 'EXECUTE'),
    ('authenticated', 'gravar_tatica', 'EXECUTE'),
    ('authenticated', 'gravar_treino', 'EXECUTE'),
    ('authenticated', 'ler_taticas', 'EXECUTE'),
    ('authenticated', 'ler_treinos', 'EXECUTE'),
    ('authenticated', 'meu_papel', 'EXECUTE'),
    ('authenticated', 'montar_tatica', 'EXECUTE'),
    ('authenticated', 'montar_treino', 'EXECUTE'),
    ('authenticated', 'mudar_papel', 'EXECUTE'),
    ('authenticated', 'pessoa_atual', 'EXECUTE'),
    ('authenticated', 'pode_convidar', 'EXECUTE'),
    ('authenticated', 'pode_editar', 'EXECUTE'),
    ('authenticated', 'tem_texto', 'EXECUTE'),
    ('authenticated', 'tipo_valido', 'EXECUTE'),
    ('authenticated', 'transferir_posse', 'EXECUTE'),
    ('authenticated', 'ver_convite', 'EXECUTE')
  ) o (quem, objeto, permissoes), string_to_table(o.permissoes, ',') p (permissao)
  union all
  select 'política', p.tabela, p.nome, p.comando || ' authenticated'
  from (values
    ('convite', 'select', 'dono e editor veem os convites'),
    ('convite', 'update', 'quem convida revoga'),
    ('equipe', 'select', 'membro vê a equipe'),
    ('equipe', 'update', 'dono renomeia a equipe'),
    ('equipe', 'delete', 'dono exclui a equipe'),
    ('estudo', 'select', 'cada um vê o próprio estudo, e quem treina vê todos'),
    ('estudo', 'insert', 'cada um marca o próprio estudo'),
    ('estudo', 'delete', 'cada um desmarca o próprio estudo'),
    ('item_treino', 'select', 'membro vê o roteiro'),
    ('membro', 'select', 'membro vê os membros'),
    ('membro', 'update', 'dono e editor definem a posição'),
    ('membro', 'delete', 'dono remove, e cada um pode sair'),
    ('perfil', 'select', 'vê o próprio perfil e o dos colegas'),
    ('tatica', 'select', 'membro vê as táticas'),
    ('tatica', 'update', 'dono e editor arquivam tática'),
    ('treino', 'select', 'membro vê os treinos'),
    ('variante', 'select', 'membro vê as variantes')
  ) p (tabela, comando, nome)
  union all
  select 'gatilho', g.tabela, g.nome, ''
  from (values
    ('auth.users', 'prancheta_criar_perfil'),
    ('prancheta.convite', 'so_muda_revogado_em'),
    ('prancheta.equipe', 'um_dono_por_equipe'),
    ('prancheta.membro', 'rebaixar_revoga_convites'),
    ('prancheta.membro', 'remover_revoga_convites'),
    ('prancheta.membro', 'so_muda_posicao'),
    ('prancheta.membro', 'um_dono_por_equipe'),
    ('prancheta.tatica', 'so_muda_arquivada_em'),
    ('prancheta.tatica', 'tatica_usada_em_treino')
  ) g (tabela, nome)
  union all
  -- A mesma lista de consertar.sql.
  select 'security definer', nome, 'roda com a permissão do dono do banco', ''
  from unnest(array[
    'aceitar_convite', 'apagar_tatica', 'criar_convite', 'criar_equipe', 'criar_perfil',
    'excluir_conta', 'exigir_dono', 'gravar_tatica', 'gravar_treino', 'meu_papel', 'mudar_papel',
    'revogar_convites', 'segurar_tatica_usada', 'transferir_posse', 'ver_convite'
  ]) nome
),
diferenca as (
  select 'sobrando' as problema, * from (table encontrado except table combinado) s
  union all
  select 'faltando', * from (table combinado except table encontrado) f
)
select problema, tipo, objeto, item, quem,
  case
    when tipo = 'política' and problema = 'sobrando'
      then format('rode: drop policy %I on prancheta.%I;', item, objeto)
    when tipo = 'gatilho' and problema = 'sobrando'
      then format('rode: drop trigger %I on %s;', item, objeto)
    when tipo in ('política', 'gatilho')
      then 'rode de novo o trecho que cria isto, copiado de supabase/migrations'
    when tipo = 'gatilho desligado' and objeto = 'auth.users'
      then 'consertar.sql não alcança esta tabela: ligue em Database > Triggers, schema auth'
    else 'rode consertar.sql'
  end as como_resolver
from diferenca
-- O que sobra antes do que falta: recriar uma política pede apagar a trocada primeiro.
order by tipo, objeto, item, problema desc;
