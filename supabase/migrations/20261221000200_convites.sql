-- Convite por link: papel, validade e revogação. O limite é de pessoas na equipe, não de usos.

create table prancheta.convite (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references prancheta.equipe (id) on delete cascade,
  -- Só o resumo do token: quem ler a tabela, ou uma cópia dela, não consegue entrar.
  -- Dispensa sal porque o token é sorteado, não escolhido por alguém.
  token_hash bytea not null unique,
  papel prancheta.papel not null check (papel <> 'dono'),
  expira_em timestamptz not null,
  revogado_em timestamptz,
  -- O primeiro nome dela aparece para quem abre o link.
  criado_por uuid default prancheta.pessoa_atual()
    references prancheta.perfil (id) on delete set null
);
create index convite_por_equipe on prancheta.convite (equipe_id);

create function prancheta.resumir_token(p_token text) returns bytea
language sql immutable set search_path = ''
as $$ select sha256(convert_to(p_token, 'UTF8')) $$;

-- Editor chama atleta; só o dono chama editor.
create function prancheta.pode_convidar(p_equipe uuid, p_papel prancheta.papel) returns boolean
language sql stable set search_path = ''
as $$
  select coalesce(
    case p_papel
      when 'atleta' then prancheta.pode_editar(p_equipe)
      when 'editor' then prancheta.meu_papel(p_equipe) = 'dono'
    end, false)
$$;

-- Devolve o token uma única vez; depois disso ninguém o recupera, só cria outro.
create function prancheta.criar_convite(
  p_equipe uuid, p_papel prancheta.papel, p_expira_em timestamptz
) returns table (id uuid, token text)
language plpgsql security definer set search_path = ''
as $$
declare
  -- Único lugar a mudar: só esta função cria convite.
  c_validade_maxima constant interval := '30 days';
  -- Dois UUIDs v4: 244 bits do gerador seguro do Postgres, sem depender de extensão.
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  -- Trava a própria linha: quem está sendo removido ou rebaixado agora não deixa para
  -- trás um link novo, que a revogação feita nesse outro pedido não veria.
  perform from prancheta.membro
  where equipe_id = p_equipe and pessoa_id = prancheta.pessoa_atual()
  for share;

  if not prancheta.pode_convidar(p_equipe, p_papel) then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  if p_expira_em <= now() then
    raise exception 'convite_vencido' using errcode = 'P0001';
  end if;
  if p_expira_em > now() + c_validade_maxima then
    raise exception 'convite_acima_do_limite' using errcode = 'P0001';
  end if;

  insert into prancheta.convite (equipe_id, token_hash, papel, expira_em)
  values (p_equipe, prancheta.resumir_token(v_token), p_papel, p_expira_em)
  returning convite.id into id;
  token := v_token;
  return next;
end
$$;

-- O motivo da recusa só aparece para quem tem o token; sem ele é sempre convite_invalido.
create function prancheta.exigir_convite_aberto(p_convite prancheta.convite) returns void
language plpgsql stable set search_path = ''
as $$
begin
  if p_convite.id is null then
    raise exception 'convite_invalido' using errcode = 'P0001';
  elsif p_convite.revogado_em is not null then
    raise exception 'convite_revogado' using errcode = 'P0001';
  elsif p_convite.expira_em <= now() then
    raise exception 'convite_vencido' using errcode = 'P0001';
  end if;
end
$$;

-- Para a tela de antes do login: o primeiro nome de quem chamou, a equipe e o papel com que se
-- entra, e nada mais. É a única função aberta a quem não entrou. "convidou" é nulo quando não
-- há nome para mostrar, ou quando no lugar dele veio um e-mail. Os espaços são os de tem_texto.
create function prancheta.ver_convite(p_token text)
returns table (convidou text, equipe text, papel prancheta.papel)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_convite prancheta.convite;
begin
  select * into v_convite from prancheta.convite
  where token_hash = prancheta.resumir_token(p_token);
  perform prancheta.exigir_convite_aberto(v_convite);

  return query
  select
    case when p.nome <> 'Sem nome' and p.nome !~ '@' then (regexp_match(p.nome,
      '[^\t-\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]+'))[1]
    end,
    e.nome, v_convite.papel
  from prancheta.equipe e left join prancheta.perfil p on p.id = v_convite.criado_por
  where e.id = v_convite.equipe_id;
end
$$;

-- Entra na equipe e devolve qual é.
create function prancheta.aceitar_convite(p_token text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  -- Contando o dono. Único lugar a mudar: só esta função põe gente em equipe que já existe.
  c_pessoas_maximas constant integer := 50;
  v_convite prancheta.convite;
begin
  select * into v_convite from prancheta.convite
  where token_hash = prancheta.resumir_token(p_token);

  -- A linha da equipe é a fila de quem entra, mesmo por links diferentes: cada um conta as
  -- vagas já com o anterior dentro.
  perform from prancheta.equipe where id = v_convite.equipe_id for no key update;

  -- Abrir o link de novo leva à equipe, sem mudar o papel, ainda que ele tenha vencido.
  if prancheta.meu_papel(v_convite.equipe_id) is not null then
    return v_convite.equipe_id;
  end if;

  -- Lê de novo, agora que chegou a vez, e espera uma revogação em curso. Tem de ser depois
  -- de olhar o papel: quem acaba de ser removido já encontra o link revogado.
  select * into v_convite from prancheta.convite where id = v_convite.id for share;
  perform prancheta.exigir_convite_aberto(v_convite);

  if (select count(*) from prancheta.membro m where m.equipe_id = v_convite.equipe_id)
     >= c_pessoas_maximas
  then
    raise exception 'equipe_cheia' using errcode = 'P0001';
  end if;

  insert into prancheta.membro (equipe_id, pessoa_id, papel)
  values (v_convite.equipe_id, prancheta.pessoa_atual(), v_convite.papel);
  return v_convite.equipe_id;
end
$$;

-- Perder papel vale também contra os links: sem isto, quem foi rebaixado sairia e
-- voltaria como editor pelo link antigo, e quem foi removido entraria de novo.
--   * Rebaixado, inclusive ao transferir a posse: caem os links de editor da equipe, e se
--     virou atleta, que não convida, também os que ele criou.
--   * Removido por outra pessoa: caem todos.
--   * Saiu por conta própria: caem os que ele criou.
create function prancheta.revogar_convites() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_saiu constant boolean := tg_op = 'DELETE';
  v_por_conta_propria constant boolean :=
    v_saiu and old.pessoa_id is not distinct from prancheta.pessoa_atual();
  v_nao_convida_mais constant boolean :=
    v_saiu or not (new.papel in ('dono', 'editor'));
begin
  update prancheta.convite set revogado_em = now()
  where equipe_id = old.equipe_id
    and revogado_em is null
    and (
      (v_saiu and not v_por_conta_propria)
      or (not v_saiu and papel = 'editor')
      or (v_nao_convida_mais and criado_por = old.pessoa_id)
    );
  return null;
end
$$;

create trigger remover_revoga_convites after delete on prancheta.membro
for each row execute function prancheta.revogar_convites();

-- O tipo papel está em ordem de poder, do maior para o menor: "maior" é rebaixamento.
create trigger rebaixar_revoga_convites after update on prancheta.membro
for each row when (new.papel > old.papel) execute function prancheta.revogar_convites();

create trigger so_muda_revogado_em before update on prancheta.convite
for each row execute function prancheta.so_muda('revogado_em');

alter table prancheta.convite enable row level security;

create policy "dono e editor veem os convites" on prancheta.convite
for select to authenticated
using (prancheta.pode_editar(equipe_id));

-- Revoga quem poderia ter criado, e revogação não se desfaz.
create policy "quem convida revoga" on prancheta.convite
for update to authenticated
using (prancheta.pode_convidar(equipe_id, papel))
with check (prancheta.pode_convidar(equipe_id, papel) and revogado_em is not null);

-- Sem token_hash: nem o dono lê o resumo.
grant
  select (id, equipe_id, papel, expira_em, revogado_em, criado_por),
  update (revogado_em)
on prancheta.convite to authenticated;

revoke execute on function
  prancheta.resumir_token(text),
  prancheta.revogar_convites(),
  prancheta.exigir_convite_aberto(prancheta.convite),
  prancheta.pode_convidar(uuid, prancheta.papel),
  prancheta.criar_convite(uuid, prancheta.papel, timestamptz),
  prancheta.ver_convite(text),
  prancheta.aceitar_convite(text)
from public;
grant execute on function
  prancheta.pode_convidar(uuid, prancheta.papel),
  prancheta.criar_convite(uuid, prancheta.papel, timestamptz),
  prancheta.aceitar_convite(text)
to authenticated;
grant execute on function prancheta.ver_convite(text) to authenticated, anon;
