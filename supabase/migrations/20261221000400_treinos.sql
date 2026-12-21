-- Calendário: treino e roteiro em ordem.

create table prancheta.treino (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references prancheta.equipe (id) on delete cascade,
  inicio timestamptz not null,
  duracao_minutos integer check (duracao_minutos > 0),
  local text not null default '' check (char_length(local) <= 200),
  objetivo text not null default '' check (char_length(objetivo) <= 2000),
  unique (id, equipe_id)
);
create index treino_por_equipe on prancheta.treino (equipe_id, inicio);

create table prancheta.item_treino (
  id uuid primary key default gen_random_uuid(),
  treino_id uuid not null,
  -- Repete a equipe do treino para as duas chaves compostas garantirem, sem gatilho,
  -- que a tática do roteiro é da mesma equipe. A referência direta à equipe é o que
  -- deixa excluí-la: o roteiro some junto com as táticas, antes da conferência abaixo.
  equipe_id uuid not null references prancheta.equipe (id) on delete cascade,
  ordem integer not null check (ordem >= 0),
  minutos integer not null check (minutos > 0),
  tatica_id uuid,
  atividade text check (atividade ~ '\S' and char_length(atividade) <= 200),
  constraint tatica_ou_atividade check (num_nonnulls(tatica_id, atividade) = 1),
  foreign key (treino_id, equipe_id)
    references prancheta.treino (id, equipe_id) on delete cascade,
  -- Sem "on delete": tática usada em treino não se apaga.
  constraint tatica_usada_em_treino foreign key (tatica_id, equipe_id)
    references prancheta.tatica (id, equipe_id)
);
create index item_por_treino on prancheta.item_treino (treino_id, equipe_id);
create index item_por_tatica on prancheta.item_treino (tatica_id, equipe_id);

alter table prancheta.treino enable row level security;
alter table prancheta.item_treino enable row level security;

create policy "membro vê os treinos" on prancheta.treino
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

create policy "dono e editor mexem nos treinos" on prancheta.treino
for all to authenticated
using (prancheta.pode_editar(equipe_id));

create policy "membro vê o roteiro" on prancheta.item_treino
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

create policy "dono e editor mexem no roteiro" on prancheta.item_treino
for all to authenticated
using (prancheta.pode_editar(equipe_id));

grant
  select,
  insert (equipe_id, inicio, duracao_minutos, local, objetivo),
  update (inicio, duracao_minutos, local, objetivo),
  delete
on prancheta.treino to authenticated;

grant
  select,
  insert (treino_id, equipe_id, ordem, minutos, tatica_id, atividade),
  update (ordem, minutos, tatica_id, atividade),
  delete
on prancheta.item_treino to authenticated;
