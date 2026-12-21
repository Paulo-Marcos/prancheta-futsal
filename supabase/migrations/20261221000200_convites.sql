-- Convite por link: papel, validade, limite de usos e revogação.

create table prancheta.convite (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references prancheta.equipe (id) on delete cascade,
  -- Só o resumo do token: quem ler a tabela, ou uma cópia dela, não consegue entrar.
  -- Dispensa sal porque o token é sorteado, não escolhido por alguém.
  token_hash bytea not null unique,
  papel prancheta.papel not null check (papel <> 'dono'),
  expira_em timestamptz not null,
  maximo_de_usos integer not null check (maximo_de_usos > 0),
  usos integer not null default 0 check (usos between 0 and maximo_de_usos),
  revogado_em timestamptz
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
  p_equipe uuid, p_papel prancheta.papel, p_expira_em timestamptz, p_maximo_de_usos integer
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  -- Teto do convite: único lugar a mudar. Só esta função cria convite.
  c_validade_maxima constant interval := '30 days';
  c_usos_maximos constant integer := 50;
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
  if p_expira_em > now() + c_validade_maxima or p_maximo_de_usos > c_usos_maximos then
    raise exception 'convite_acima_do_limite' using errcode = 'P0001';
  end if;

  insert into prancheta.convite (equipe_id, token_hash, papel, expira_em, maximo_de_usos)
  values (p_equipe, prancheta.resumir_token(v_token), p_papel, p_expira_em, p_maximo_de_usos);
  return v_token;
end
$$;

-- Entra na equipe e devolve qual é. O motivo da recusa só aparece para quem tem o
-- token; sem ele a resposta é sempre convite_invalido.
create function prancheta.aceitar_convite(p_token text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_convite prancheta.convite;
begin
  -- "for update" põe em fila quem aceita ao mesmo tempo: cada um confere o limite já
  -- com o uso anterior contado, e uma revogação em curso é esperada.
  select * into v_convite from prancheta.convite
  where token_hash = prancheta.resumir_token(p_token)
  for update;
  if not found then
    raise exception 'convite_invalido' using errcode = 'P0001';
  end if;

  -- Abrir o link de novo leva à equipe, sem gastar uso nem mudar o papel.
  if prancheta.meu_papel(v_convite.equipe_id) is not null then
    return v_convite.equipe_id;
  end if;

  if v_convite.revogado_em is not null then
    raise exception 'convite_revogado' using errcode = 'P0001';
  elsif v_convite.expira_em <= now() then
    raise exception 'convite_vencido' using errcode = 'P0001';
  elsif v_convite.usos >= v_convite.maximo_de_usos then
    raise exception 'convite_esgotado' using errcode = 'P0001';
  end if;

  -- O conflito só acontece se a mesma pessoa aceitar dois convites da equipe ao mesmo
  -- tempo: entra uma vez, e o segundo convite não gasta uso.
  insert into prancheta.membro (equipe_id, pessoa_id, papel)
  values (v_convite.equipe_id, prancheta.pessoa_atual(), v_convite.papel)
  on conflict (equipe_id, pessoa_id) do nothing;
  if found then
    update prancheta.convite set usos = usos + 1 where id = v_convite.id;
  end if;
  return v_convite.equipe_id;
end
$$;

-- Perder papel vale também contra os links: sem isto, quem foi rebaixado sairia e
-- voltaria como editor pelo link antigo, e quem foi removido entraria de novo.
--   * Rebaixado, inclusive ao transferir a posse: caem os links de editor da equipe.
--   * Removido por outra pessoa: caem todos.
--   * Saiu por conta própria: nada muda.
create function prancheta.revogar_convites() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and old.pessoa_id is not distinct from prancheta.pessoa_atual() then
    return null;
  end if;

  update prancheta.convite set revogado_em = now()
  where equipe_id = old.equipe_id
    and revogado_em is null
    and (tg_op = 'DELETE' or papel = 'editor');
  return null;
end
$$;

create trigger remover_revoga_convites after delete on prancheta.membro
for each row execute function prancheta.revogar_convites();

-- O tipo papel está em ordem de poder, do maior para o menor: "maior" é rebaixamento.
create trigger rebaixar_revoga_convites after update on prancheta.membro
for each row when (new.papel > old.papel) execute function prancheta.revogar_convites();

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
  select (id, equipe_id, papel, expira_em, maximo_de_usos, usos, revogado_em),
  update (revogado_em)
on prancheta.convite to authenticated;

revoke execute on function
  prancheta.resumir_token(text),
  prancheta.revogar_convites(),
  prancheta.pode_convidar(uuid, prancheta.papel),
  prancheta.criar_convite(uuid, prancheta.papel, timestamptz, integer),
  prancheta.aceitar_convite(text)
from public;
grant execute on function
  prancheta.pode_convidar(uuid, prancheta.papel),
  prancheta.criar_convite(uuid, prancheta.papel, timestamptz, integer),
  prancheta.aceitar_convite(text)
to authenticated;
