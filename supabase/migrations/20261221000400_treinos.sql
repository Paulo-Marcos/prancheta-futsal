-- Calendário: treino e roteiro em ordem.

-- Dia e horas são os da parede do ginásio, sem fuso: quem abre o app em outra cidade vê o
-- mesmo treino. Fim antes do começo é do dia seguinte.
create table prancheta.treino (
  equipe_id uuid not null references prancheta.equipe (id) on delete cascade,
  id prancheta.id_do_aparelho not null,
  foco text not null check (prancheta.tem_texto(foco) and char_length(foco) <= 60),
  -- Fora disto há "infinity" e antes de Cristo, que o app não lê.
  dia date not null check (dia between '0001-01-01' and '9999-12-31'),
  -- O Postgres aceita 24:00; o relógio, não.
  comeca time not null check (comeca < '24:00'),
  termina time not null check (termina < '24:00'),
  local text not null check (prancheta.tem_texto(local) and char_length(local) <= 60),
  objetivo text check (char_length(objetivo) <= 140),
  cancelado boolean not null,
  -- As mesmas regras de prancheta.tatica.
  revisao uuid not null default gen_random_uuid(),
  mudado_em timestamptz not null default now(),
  mudado_por uuid default prancheta.pessoa_atual()
    references prancheta.perfil (id) on delete set null,
  primary key (equipe_id, id),
  constraint comeco_diferente_do_fim check (comeca <> termina)
);

create table prancheta.item_treino (
  equipe_id uuid not null,
  treino_id prancheta.id_do_aparelho not null,
  -- Só é único dentro do treino: todo roteiro tem o seu "item-1".
  id prancheta.id_do_aparelho not null,
  -- O app não limita o roteiro; cem itens é folga, para um pedido não encher o banco.
  ordem integer not null check (ordem between 1 and 100),
  minutos integer not null check (minutos between 1 and 180),
  -- Sem chave estrangeira: o roteiro também aponta para as táticas de exemplo, que moram no
  -- app, e guarda o nome de quando entrou para dizer o que falta. O id é procurado só nesta
  -- equipe. Quem segura a tática usada é o gatilho abaixo.
  tatica_id prancheta.id_do_aparelho,
  tatica_nome text check (prancheta.tem_texto(tatica_nome) and char_length(tatica_nome) <= 80),
  variante_id prancheta.id_do_aparelho,
  variante_nome text
    check (prancheta.tem_texto(variante_nome) and char_length(variante_nome) <= 60),
  atividade text check (prancheta.tem_texto(atividade) and char_length(atividade) <= 60),
  constraint tatica_ou_atividade check (
    num_nonnulls(tatica_id, tatica_nome, variante_id, variante_nome)
      = case when atividade is null then 4 else 0 end
  ),
  primary key (equipe_id, treino_id, id),
  foreign key (equipe_id, treino_id)
    references prancheta.treino (equipe_id, id) on delete cascade
);
create index item_por_tatica on prancheta.item_treino (equipe_id, tatica_id);

-- Treino cancelado conta: ele continua no calendário e pode voltar. Vale também pelo painel
-- do Supabase, e só deixa passar a exclusão da equipe inteira.
create function prancheta.segurar_tatica_usada() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if exists (
       select from prancheta.item_treino i
       where i.equipe_id = old.equipe_id and i.tatica_id = old.id
     )
     and exists (select from prancheta.equipe e where e.id = old.equipe_id)
  then
    raise exception 'tatica_usada_em_treino' using errcode = 'P0001';
  end if;
  return old;
end
$$;

create trigger tatica_usada_em_treino before delete on prancheta.tatica
for each row execute function prancheta.segurar_tatica_usada();

-- ---------------------------------------------------------------------------
-- Ler e gravar, como em prancheta.tatica
-- ---------------------------------------------------------------------------

create function prancheta.montar_treino(p_equipe uuid, p_id text) returns json
language sql stable set search_path = ''
as $$
  select json_strip_nulls(json_build_object(
    'versao', 1, 'id', t.id, 'foco', t.foco, 'dia', t.dia,
    'comeca', to_char(t.comeca, 'HH24:MI'), 'termina', to_char(t.termina, 'HH24:MI'),
    'local', t.local, 'objetivo', t.objetivo, 'cancelado', nullif(t.cancelado, false),
    'roteiro', (
      select coalesce(json_agg(
        case when i.atividade is null then json_build_object(
          'id', i.id, 'tipo', 'tatica', 'minutos', i.minutos,
          'tatica', json_build_object('id', i.tatica_id, 'nome', i.tatica_nome),
          'variante', json_build_object('id', i.variante_id, 'nome', i.variante_nome)
        ) else json_build_object(
          'id', i.id, 'tipo', 'atividade', 'nome', i.atividade, 'minutos', i.minutos
        ) end order by i.ordem), '[]')
      from prancheta.item_treino i where i.equipe_id = t.equipe_id and i.treino_id = t.id
    )
  ))
  from prancheta.treino t where t.equipe_id = p_equipe and t.id = p_id
$$;

create function prancheta.ler_treinos(p_equipe uuid)
returns table (treino json, revisao uuid, mudado_em timestamptz, mudado_por uuid)
language sql stable set search_path = ''
as $$
  select prancheta.montar_treino(t.equipe_id, t.id), t.revisao, t.mudado_em, t.mudado_por
  from prancheta.treino t where t.equipe_id = p_equipe
  order by t.id desc
$$;

create function prancheta.gravar_treino(p_equipe uuid, p_treino json, p_revisao uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id constant text := p_treino ->> 'id';
  v_revisao uuid;
begin
  perform prancheta.abrir_edicao(p_equipe);

  select revisao into v_revisao from prancheta.treino where equipe_id = p_equipe and id = v_id;
  -- Aqui o jsonb vê tudo: nada no treino depende da ordem das chaves.
  if prancheta.montar_treino(p_equipe, v_id)::jsonb = p_treino::jsonb then
    return v_revisao;
  end if;
  if v_revisao is distinct from p_revisao then
    raise exception 'mudou_no_servidor' using errcode = 'P0001';
  end if;
  if not prancheta.lista_cabe(p_treino -> 'roteiro', 0, 100) then
    raise exception 'documento_invalido' using errcode = '22023';
  end if;
  -- Os cancelados e os que já passaram contam.
  if v_revisao is null
    and (select count(*) from prancheta.treino where equipe_id = p_equipe) >= 2000
  then
    raise exception 'limite_atingido' using errcode = 'P0001';
  end if;

  insert into prancheta.treino (
    equipe_id, id, foco, dia, comeca, termina, local, objetivo, cancelado
  )
  values (
    p_equipe, v_id, p_treino ->> 'foco', (p_treino ->> 'dia')::date,
    (p_treino ->> 'comeca')::time, (p_treino ->> 'termina')::time, p_treino ->> 'local',
    p_treino ->> 'objetivo', coalesce((p_treino ->> 'cancelado')::boolean, false)
  )
  on conflict (equipe_id, id) do update set
    foco = excluded.foco, dia = excluded.dia, comeca = excluded.comeca,
    termina = excluded.termina, local = excluded.local, objetivo = excluded.objetivo,
    cancelado = excluded.cancelado, revisao = excluded.revisao,
    mudado_em = excluded.mudado_em, mudado_por = excluded.mudado_por
  returning revisao into v_revisao;

  delete from prancheta.item_treino where equipe_id = p_equipe and treino_id = v_id;
  insert into prancheta.item_treino (
    equipe_id, treino_id, id, ordem, minutos,
    tatica_id, tatica_nome, variante_id, variante_nome, atividade
  )
  select p_equipe, v_id, i.value ->> 'id', i.ordinality, (i.value ->> 'minutos')::integer,
    i.value #>> '{tatica,id}', i.value #>> '{tatica,nome}',
    i.value #>> '{variante,id}', i.value #>> '{variante,nome}', i.value ->> 'nome'
  from json_array_elements(p_treino -> 'roteiro') with ordinality i;

  if prancheta.montar_treino(p_equipe, v_id)::jsonb is distinct from p_treino::jsonb then
    raise exception 'documento_invalido' using errcode = '22023';
  end if;
  return v_revisao;
end
$$;

-- ---------------------------------------------------------------------------
-- Políticas e concessões. Treino não tem como ser apagado: cancela-se.
-- ---------------------------------------------------------------------------

alter table prancheta.treino enable row level security;
alter table prancheta.item_treino enable row level security;

create policy "membro vê os treinos" on prancheta.treino
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

create policy "membro vê o roteiro" on prancheta.item_treino
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

grant select on prancheta.treino, prancheta.item_treino to authenticated;

revoke execute on function
  prancheta.segurar_tatica_usada(),
  prancheta.montar_treino(uuid, text),
  prancheta.ler_treinos(uuid),
  prancheta.gravar_treino(uuid, json, uuid)
from public;
grant execute on function
  prancheta.montar_treino(uuid, text),
  prancheta.ler_treinos(uuid),
  prancheta.gravar_treino(uuid, json, uuid)
to authenticated;
