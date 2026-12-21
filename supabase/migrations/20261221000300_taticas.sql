-- Repositório de táticas: variantes com desenho, vídeos, áudios e estudo.

create table prancheta.tatica (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null references prancheta.equipe (id) on delete cascade,
  nome text not null check (nome ~ '\S' and char_length(nome) <= 80),
  tipo text not null check (tipo ~ '\S' and char_length(tipo) <= 40),
  sistema text not null default '' check (char_length(sistema) <= 40),
  texto text not null default '' check (char_length(texto) <= 10000),
  arquivada_em timestamptz,
  -- A tática é da equipe: se quem criou apagar a conta, ela fica sem autor.
  criada_por uuid default prancheta.pessoa_atual()
    references prancheta.perfil (id) on delete set null,
  -- Alvo das chaves compostas: prova que a tática citada é da mesma equipe.
  unique (id, equipe_id)
);
create index tatica_por_equipe on prancheta.tatica (equipe_id);
create index tatica_por_autor on prancheta.tatica (criada_por);

-- Confere só o que quebraria a leitura; as regras da jogada são de lerDesenho, no app.
-- Nunca devolve nulo: um CHECK nulo deixaria passar.
create function prancheta.desenho_valido(p_desenho jsonb) returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(
    p_desenho -> 'versao' = '1'::jsonb
    and jsonb_typeof(p_desenho #> '{inicio,pecas}') = 'object'
    and jsonb_typeof(p_desenho #> '{inicio,bola}') in ('string', 'array')
    and case jsonb_typeof(p_desenho -> 'passos')
      when 'array' then jsonb_array_length(p_desenho -> 'passos') <= 30
    end
    -- Uma jogada de 30 passos com as 10 peças em curva fica abaixo de 64 kB.
    and octet_length(p_desenho::text) <= 65536,
    false)
$$;

create table prancheta.variante (
  id uuid primary key default gen_random_uuid(),
  tatica_id uuid not null references prancheta.tatica (id) on delete cascade,
  nome text not null check (nome ~ '\S' and char_length(nome) <= 80),
  quando_usar text not null default '' check (char_length(quando_usar) <= 500),
  ordem integer not null check (ordem >= 0),
  desenho jsonb not null check (prancheta.desenho_valido(desenho))
);
create index variante_por_tatica on prancheta.variante (tatica_id);

create table prancheta.video (
  id uuid primary key default gen_random_uuid(),
  tatica_id uuid not null references prancheta.tatica (id) on delete cascade,
  -- Só https: o link vira toque na tela, e "javascript:" ou "data:" seriam execução.
  url text not null check (url ~ '^https://\S+$' and char_length(url) <= 2048)
);
create index video_por_tatica on prancheta.video (tatica_id);

-- Lê a equipe do caminho "<equipe>/<arquivo>". Nulo quando não segue o formato;
-- o arquivo começa por letra ou número, para "." e ".." não passarem.
create function prancheta.equipe_do_audio(p_caminho text) returns uuid
language sql immutable set search_path = ''
as $$
  select case
    when p_caminho ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[A-Za-z0-9][A-Za-z0-9._-]*$'
    then split_part(p_caminho, '/', 1)::uuid
  end
$$;

create table prancheta.audio (
  id uuid primary key default gen_random_uuid(),
  tatica_id uuid not null references prancheta.tatica (id) on delete cascade,
  caminho text not null unique
    check (prancheta.equipe_do_audio(caminho) is not null and char_length(caminho) <= 200),
  duracao_segundos integer not null check (duracao_segundos > 0)
);
create index audio_por_tatica on prancheta.audio (tatica_id);

-- "Já estudei": a linha existir é a marca. equipe_id está aqui para o banco garantir
-- que só membro estuda, e só tática da própria equipe; quem sai leva a marca junto.
create table prancheta.estudo (
  tatica_id uuid not null,
  pessoa_id uuid not null default prancheta.pessoa_atual(),
  equipe_id uuid not null,
  primary key (tatica_id, pessoa_id),
  foreign key (tatica_id, equipe_id)
    references prancheta.tatica (id, equipe_id) on delete cascade,
  foreign key (equipe_id, pessoa_id)
    references prancheta.membro (equipe_id, pessoa_id) on delete cascade
);
create index estudo_por_membro on prancheta.estudo (equipe_id, pessoa_id);

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

alter table prancheta.tatica enable row level security;
alter table prancheta.variante enable row level security;
alter table prancheta.video enable row level security;
alter table prancheta.audio enable row level security;
alter table prancheta.estudo enable row level security;

create policy "membro vê as táticas" on prancheta.tatica
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

create policy "dono e editor criam tática" on prancheta.tatica
for insert to authenticated
with check (prancheta.pode_editar(equipe_id));

create policy "dono e editor editam tática" on prancheta.tatica
for update to authenticated
using (prancheta.pode_editar(equipe_id));

-- Nas filhas, a consulta a tatica passa pela política dela: só acha a da equipe.
create policy "membro vê as variantes" on prancheta.variante
for select to authenticated
using (exists (select from prancheta.tatica t where t.id = variante.tatica_id));

create policy "dono e editor mexem nas variantes" on prancheta.variante
for all to authenticated
using (exists (
  select from prancheta.tatica t
  where t.id = variante.tatica_id and prancheta.pode_editar(t.equipe_id)
));

create policy "membro vê os vídeos" on prancheta.video
for select to authenticated
using (exists (select from prancheta.tatica t where t.id = video.tatica_id));

create policy "dono e editor mexem nos vídeos" on prancheta.video
for all to authenticated
using (exists (
  select from prancheta.tatica t
  where t.id = video.tatica_id and prancheta.pode_editar(t.equipe_id)
));

create policy "membro vê os áudios" on prancheta.audio
for select to authenticated
using (exists (select from prancheta.tatica t where t.id = audio.tatica_id));

-- O arquivo tem de estar na pasta da equipe da tática.
create policy "dono e editor mexem nos áudios" on prancheta.audio
for all to authenticated
using (exists (
  select from prancheta.tatica t
  where t.id = audio.tatica_id
    and t.equipe_id = prancheta.equipe_do_audio(audio.caminho)
    and prancheta.pode_editar(t.equipe_id)
));

create policy "cada um vê o próprio estudo, e quem treina vê todos" on prancheta.estudo
for select to authenticated
using (
  pessoa_id = (select prancheta.pessoa_atual())
  or prancheta.pode_editar(equipe_id)
);

-- Ser membro da equipe quem garante é a chave estrangeira para membro.
create policy "cada um marca o próprio estudo" on prancheta.estudo
for insert to authenticated
with check (pessoa_id = (select prancheta.pessoa_atual()));

create policy "cada um desmarca o próprio estudo" on prancheta.estudo
for delete to authenticated
using (pessoa_id = (select prancheta.pessoa_atual()));

-- ---------------------------------------------------------------------------
-- Concessões
-- ---------------------------------------------------------------------------

-- Tática não tem DELETE para ninguém: arquiva-se. equipe_id e criada_por não se
-- editam, senão quem está em duas equipes levaria a tática de uma para a outra.
grant
  select,
  insert (equipe_id, nome, tipo, sistema, texto),
  update (nome, tipo, sistema, texto, arquivada_em)
on prancheta.tatica to authenticated;

grant
  select,
  insert (tatica_id, nome, quando_usar, ordem, desenho),
  update (nome, quando_usar, ordem, desenho),
  delete
on prancheta.variante to authenticated;

grant select, insert (tatica_id, url), update (url), delete
on prancheta.video to authenticated;

grant select, insert (tatica_id, caminho, duracao_segundos), delete
on prancheta.audio to authenticated;

grant select, insert (tatica_id, equipe_id, pessoa_id), delete
on prancheta.estudo to authenticated;

revoke execute on function
  prancheta.desenho_valido(jsonb),
  prancheta.equipe_do_audio(text)
from public;
-- Quem grava precisa executar as conferências da tabela.
grant execute on function
  prancheta.desenho_valido(jsonb),
  prancheta.equipe_do_audio(text)
to authenticated;
