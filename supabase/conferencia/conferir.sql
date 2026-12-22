-- Mostra o que está diferente do combinado nas concessões do schema prancheta.
-- Nenhuma linha: está tudo certo. Qualquer linha: rode consertar.sql e confira de novo.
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
encontrado (quem, objeto, permissao) as (
  select case quem when 0 then 'public' else pg_get_userbyid(quem)::text end,
    objeto::text, permissao::text
  from concedido where quem <> dono
),
combinado (quem, objeto, permissao) as (
  select o.quem, o.objeto, btrim(p.permissao, E' \n')
  from (values
    ('anon', 'o schema', 'USAGE'),
    ('anon', 'ver_convite', 'EXECUTE'),
    ('authenticated', 'o schema', 'USAGE'),
    ('authenticated', 'audio',
      'DELETE, SELECT, INSERT equipe_id, INSERT tatica_id, INSERT caminho, INSERT duracao_segundos'),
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
    ('authenticated', 'video',
      'DELETE, SELECT, INSERT equipe_id, INSERT tatica_id, INSERT url, UPDATE url'),
    ('authenticated', 'aceitar_convite', 'EXECUTE'),
    ('authenticated', 'apagar_tatica', 'EXECUTE'),
    ('authenticated', 'capa_valida', 'EXECUTE'),
    ('authenticated', 'criar_convite', 'EXECUTE'),
    ('authenticated', 'criar_equipe', 'EXECUTE'),
    ('authenticated', 'equipe_do_audio', 'EXECUTE'),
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
)
select 'sobrando' as problema, * from (table encontrado except table combinado) s
union all
select 'faltando', * from (table combinado except table encontrado) f
order by quem, objeto, permissao;
