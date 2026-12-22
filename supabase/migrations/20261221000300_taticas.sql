-- Repositório de táticas: variantes com desenho, vídeos, áudios e estudo.
--
-- O id é o que o aparelho sorteou, e só vale dentro da equipe: a chave é sempre
-- (equipe_id, id). Assim subir de novo não duplica, a mesma tática cabe em duas equipes, e
-- o id de uma nada diz sobre a outra (ADR 0007).

-- "mbq1x2y3-a1b2c3" do sorteio, "variante-1" e "item-1" da numeração.
create domain prancheta.id_do_aparelho as text collate "C"
check (value ~ '^[0-9a-z]+(-[0-9a-z]+)*$' and char_length(value) <= 40);

-- Os limites de tamanho são os de src/dominio/link/formato.ts, e os espaços são os que o
-- JavaScript tira no trim: o "\s" daqui não conhece todos.
create function prancheta.tem_texto(p_texto text) returns boolean
language sql immutable set search_path = ''
as $$
  select p_texto ~ '[^\t-\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]'
$$;

-- Espaço, só o comum, um por vez e no meio: é o que ehTipo cobra ao ler.
create function prancheta.tipo_valido(p_tipo text) returns boolean
language sql immutable set search_path = ''
as $$
  select char_length(p_tipo) between 1 and 40 and p_tipo !~
    '^ | $|  |[\t-\r\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]'
$$;

-- ---------------------------------------------------------------------------
-- O desenho: as mesmas recusas de problemasDoDesenho, no app. O que um editor grava, a
-- equipe inteira abre. E, por dentro, nada que o app não conheça: ninguém veria, e encheria
-- o banco. Nenhuma destas devolve nulo: um CHECK nulo deixaria passar.
-- ---------------------------------------------------------------------------

-- Em metros, com a folga de 1,5 m em volta. p_topo é onde a parte da quadra começa. O
-- tamanho é o de dois números com casas de sobra: sem ele, caberiam milhares.
create function prancheta.ponto_valido(p_ponto jsonb, p_topo numeric) returns boolean
language sql immutable set search_path = ''
as $$
  select case
    when jsonb_typeof(p_ponto) is distinct from 'array' or jsonb_array_length(p_ponto) <> 2
      or char_length(p_ponto::text) > 100
      or jsonb_typeof(p_ponto -> 0) <> 'number' or jsonb_typeof(p_ponto -> 1) <> 'number'
    then false
    else (p_ponto ->> 0)::numeric between -1.5 and 21.5
      and (p_ponto ->> 1)::numeric between p_topo and 41.5
  end
$$;

-- Com uma peça que está em quadra, ou solta num ponto.
create function prancheta.bola_valida(p_bola jsonb, p_pecas jsonb, p_topo numeric)
returns boolean
language sql immutable set search_path = ''
as $$
  select case jsonb_typeof(p_bola)
    when 'string' then p_pecas ? (p_bola #>> '{}')
    else prancheta.ponto_valido(p_bola, p_topo)
  end
$$;

create function prancheta.passo_valido(p_passo jsonb, p_pecas jsonb, p_topo numeric)
returns boolean
language sql immutable set search_path = ''
as $$
  select case
    when jsonb_typeof(p_passo -> 'texto') is distinct from 'string'
      or jsonb_typeof(p_passo -> 'movimentos') is distinct from 'object'
      or p_passo - array['texto', 'movimentos', 'bola', 'bloqueio'] <> '{}'
    then false
    else char_length(p_passo ->> 'texto') <= 200
      and prancheta.bola_valida(p_passo -> 'bola', p_pecas, p_topo)
      and (
        not p_passo ? 'bloqueio'
        or coalesce(
          p_passo ->> 'bloqueio' in ('F', 'D', 'E', 'P') and p_pecas ? (p_passo ->> 'bloqueio'),
          false)
      )
      and not exists (
        select from jsonb_each(p_passo -> 'movimentos') m
        where not p_pecas ? m.key
          or not prancheta.ponto_valido(m.value -> 'ate', p_topo)
          or (m.value ? 'via' and not prancheta.ponto_valido(m.value -> 'via', p_topo))
          or m.value - array['ate', 'via'] <> '{}'
      )
  end
$$;

create function prancheta.desenho_valido(p_desenho json) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  v_desenho constant jsonb := p_desenho;
  v_pecas constant jsonb := v_desenho #> '{inicio,pecas}';
  v_passos constant jsonb := v_desenho -> 'passos';
  v_topo numeric;
begin
  -- Uma jogada de 30 passos com as 10 peças em curva fica abaixo de 64 kB.
  if octet_length(p_desenho::text) > 65536
    -- O jsonb tem um espaço depois de cada sinal e nenhuma chave repetida. O que o app manda
    -- não tem espaço nenhum: maior do que ele, só com enchimento.
    or octet_length(p_desenho::text) > octet_length(v_desenho::text)
    or v_desenho -> 'versao' is distinct from '1'::jsonb
    or jsonb_typeof(v_pecas) is distinct from 'object'
    or jsonb_typeof(v_passos) is distinct from 'array'
    or v_desenho - array['versao', 'parte', 'inicio', 'passos'] <> '{}'
    or (v_desenho -> 'inicio') - array['pecas', 'bola'] <> '{}'
  then
    return false;
  end if;

  -- Sem a parte é ataque, que sempre aceitou a quadra toda. A defesa fica na metade dela.
  v_topo := case coalesce(v_desenho -> 'parte', '"ataque"')
    when '"ataque"' then -1.5
    when '"inteira"' then -1.5
    when '"defesa"' then 18.5
  end;

  return v_topo is not null
    and jsonb_array_length(v_passos) <= 30
    and prancheta.bola_valida(v_desenho #> '{inicio,bola}', v_pecas, v_topo)
    and not exists (
      select from jsonb_each(v_pecas) p
      where p.key not in ('F', 'D', 'E', 'P', 'G', 'X1', 'X2', 'X3', 'X4', 'GA')
        or not prancheta.ponto_valido(p.value, v_topo)
    )
    and not exists (
      select from jsonb_array_elements(v_passos) p
      where not prancheta.passo_valido(p.value, v_pecas, v_topo)
    );
end
$$;

-- O passo e o canto do recorte, em metros. O canto sai um pouco da quadra, nunca muito.
create function prancheta.capa_valida(p_capa json) returns boolean
language sql immutable set search_path = ''
as $$
  select case
    when char_length(p_capa::text) > 200
      or json_typeof(p_capa -> 'passo') is distinct from 'number'
      or json_typeof(p_capa -> 'canto') is distinct from 'array'
      or json_array_length(p_capa -> 'canto') <> 2
      or json_typeof(p_capa #> '{canto,0}') <> 'number'
      or json_typeof(p_capa #> '{canto,1}') <> 'number'
      or p_capa::jsonb - array['passo', 'canto'] <> '{}'
    then false
    else p_capa ->> 'passo' ~ '^\d+$'
      and (p_capa ->> 'passo')::numeric <= 30
      and (p_capa #>> '{canto,0}')::numeric between -10 and 50
      and (p_capa #>> '{canto,1}')::numeric between -10 and 50
  end
$$;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

-- Campo opcional é nulo quando o aparelho não o tem: vazio e ausente voltam cada um como foi.
create table prancheta.tatica (
  equipe_id uuid not null references prancheta.equipe (id) on delete cascade,
  id prancheta.id_do_aparelho not null,
  -- A que chegou por link e virou esta. Só para o app reconhecer uma versão nova dela.
  origem prancheta.id_do_aparelho,
  nome text not null check (prancheta.tem_texto(nome) and char_length(nome) <= 80),
  tipo text not null check (prancheta.tipo_valido(tipo)),
  sistema text check (char_length(sistema) <= 20),
  texto text check (char_length(texto) <= 600),
  capa json not null check (prancheta.capa_valida(capa)),
  arquivada_em timestamptz,
  -- Troca a cada gravação. É sorteada, e não contada, para a tática apagada e criada de novo
  -- com o mesmo id não repetir uma revisão que alguém ainda tenha.
  revisao uuid not null default gen_random_uuid(),
  mudada_em timestamptz not null default now(),
  -- A tática é da equipe: se a pessoa apagar a conta, ela fica sem o nome de quem foi.
  mudada_por uuid default prancheta.pessoa_atual()
    references prancheta.perfil (id) on delete set null,
  criada_por uuid default prancheta.pessoa_atual()
    references prancheta.perfil (id) on delete set null,
  primary key (equipe_id, id)
);

create table prancheta.variante (
  equipe_id uuid not null,
  tatica_id prancheta.id_do_aparelho not null,
  -- Só é único dentro da tática: toda tática tem a sua "variante-1".
  id prancheta.id_do_aparelho not null,
  -- A primeira é a principal.
  ordem integer not null check (ordem between 1 and 20),
  nome text not null check (prancheta.tem_texto(nome) and char_length(nome) <= 60),
  quando_usar text not null check (char_length(quando_usar) <= 200),
  -- json, e não jsonb, que reordenaria as chaves: a ordem das peças é a em que o app as
  -- desenha, umas sobre as outras.
  desenho json not null check (prancheta.desenho_valido(desenho)),
  primary key (equipe_id, tatica_id, id),
  foreign key (equipe_id, tatica_id)
    references prancheta.tatica (equipe_id, id) on delete cascade
);

create table prancheta.video (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid not null,
  tatica_id prancheta.id_do_aparelho not null,
  -- Só https: o link vira toque na tela, e "javascript:" ou "data:" seriam execução.
  url text not null check (url ~ '^https://\S+$' and char_length(url) <= 2048),
  foreign key (equipe_id, tatica_id)
    references prancheta.tatica (equipe_id, id) on delete cascade
);
create index video_por_tatica on prancheta.video (equipe_id, tatica_id);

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
  equipe_id uuid not null,
  tatica_id prancheta.id_do_aparelho not null,
  caminho text not null unique
    check (prancheta.equipe_do_audio(caminho) is not null and char_length(caminho) <= 200),
  duracao_segundos integer not null check (duracao_segundos > 0),
  foreign key (equipe_id, tatica_id)
    references prancheta.tatica (equipe_id, id) on delete cascade
);
create index audio_por_tatica on prancheta.audio (equipe_id, tatica_id);

-- Vinte por tática. Depois de inserir, e não antes: a política já recusou quem não pode, e
-- quem é de fora não descobre nada pelo erro. Trava a tática para dois ao mesmo tempo não
-- passarem juntos na última vaga.
create function prancheta.limitar_anexos() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_quantos integer;
begin
  perform from prancheta.tatica
  where equipe_id = new.equipe_id and id = new.tatica_id
  for no key update;
  execute format(
    'select count(*) from prancheta.%I where equipe_id = $1 and tatica_id = $2', tg_table_name
  ) into v_quantos using new.equipe_id, new.tatica_id;
  if v_quantos > 20 then
    raise exception 'limite_atingido' using errcode = 'P0001';
  end if;
  return null;
end
$$;

create trigger limitar_videos after insert on prancheta.video
for each row execute function prancheta.limitar_anexos();

create trigger limitar_audios after insert on prancheta.audio
for each row execute function prancheta.limitar_anexos();

create trigger so_muda_arquivada_em before update on prancheta.tatica
for each row execute function prancheta.so_muda('arquivada_em');

create trigger so_muda_url before update on prancheta.video
for each row execute function prancheta.so_muda('url');

-- "Já estudei": a linha existir é a marca. As duas chaves garantem que só membro estuda, e
-- só tática da própria equipe; quem sai leva a marca junto.
create table prancheta.estudo (
  equipe_id uuid not null,
  tatica_id prancheta.id_do_aparelho not null,
  pessoa_id uuid not null default prancheta.pessoa_atual(),
  primary key (equipe_id, tatica_id, pessoa_id),
  foreign key (equipe_id, tatica_id)
    references prancheta.tatica (equipe_id, id) on delete cascade,
  foreign key (equipe_id, pessoa_id)
    references prancheta.membro (equipe_id, pessoa_id) on delete cascade
);
create index estudo_por_membro on prancheta.estudo (equipe_id, pessoa_id);

-- ---------------------------------------------------------------------------
-- Ler: a tática como o app a escreveu
-- ---------------------------------------------------------------------------

-- Com a permissão de quem chama: da tática de outra equipe não vem nada.
create function prancheta.montar_tatica(p_equipe uuid, p_id text) returns json
language sql stable set search_path = ''
as $$
  -- Campo ausente não volta como nulo.
  select json_strip_nulls(json_build_object(
    'id', t.id, 'origem', t.origem, 'nome', t.nome, 'tipo', t.tipo, 'sistema', t.sistema,
    'texto', t.texto, 'capa', t.capa,
    'variantes', (
      select json_agg(json_build_object(
        'id', v.id, 'nome', v.nome, 'quandoUsar', v.quando_usar, 'desenho', v.desenho
      ) order by v.ordem)
      from prancheta.variante v where v.equipe_id = t.equipe_id and v.tatica_id = t.id
    )
  ))
  from prancheta.tatica t where t.equipe_id = p_equipe and t.id = p_id
$$;

-- Todas da equipe, com as arquivadas, que os treinos ainda abrem. Da mais nova para a mais
-- antiga: o id começa pela hora em que ela nasceu.
create function prancheta.ler_taticas(p_equipe uuid)
returns table (
  tatica json, revisao uuid, arquivada_em timestamptz,
  criada_por uuid, mudada_em timestamptz, mudada_por uuid
)
language sql stable set search_path = ''
as $$
  select prancheta.montar_tatica(t.equipe_id, t.id), t.revisao, t.arquivada_em,
    t.criada_por, t.mudada_em, t.mudada_por
  from prancheta.tatica t where t.equipe_id = p_equipe
  order by t.id desc
$$;

-- ---------------------------------------------------------------------------
-- Gravar: só por função, porque ninguém tem concessão de escrever nas tabelas. Direto nelas
-- a revisão seria um pedido de favor ao app (ADR 0007).
-- ---------------------------------------------------------------------------

-- Confere a permissão e entra na fila da equipe: até o fim do pedido, mais ninguém grava nem
-- apaga conteúdo dela. É o que deixa as funções abaixo compararem antes e escreverem depois.
create function prancheta.abrir_edicao(p_equipe uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  perform from prancheta.equipe
  where id = p_equipe and prancheta.pode_editar(id)
  for no key update;
  if not found then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
end
$$;

create function prancheta.lista_cabe(p_lista json, p_minimo integer, p_maximo integer)
returns boolean
language sql immutable set search_path = ''
as $$
  select case json_typeof(p_lista)
    when 'array' then json_array_length(p_lista) between p_minimo and p_maximo
    else false
  end
$$;

-- Recebe a tática inteira e a revisão de onde a edição partiu, nula se ela é nova. Devolve a
-- revisão que passou a valer.
create function prancheta.gravar_tatica(p_equipe uuid, p_tatica json, p_revisao uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id constant text := p_tatica ->> 'id';
  v_revisao uuid;
begin
  perform prancheta.abrir_edicao(p_equipe);

  select revisao into v_revisao from prancheta.tatica where equipe_id = p_equipe and id = v_id;
  -- Já está gravado assim: a resposta se perdeu na rede e o app mandou de novo. Os desenhos se
  -- comparam pelo texto, porque o jsonb não vê a ordem das peças, e ela é parte do desenho.
  if prancheta.montar_tatica(p_equipe, v_id)::jsonb = p_tatica::jsonb
    and (
      select string_agg(v.desenho::text, ' ' order by v.ordem)
      from prancheta.variante v where v.equipe_id = p_equipe and v.tatica_id = v_id
    ) = (
      select string_agg((v.value -> 'desenho')::text, ' ' order by v.ordinality)
      from json_array_elements(p_tatica -> 'variantes') with ordinality v
    )
  then
    return v_revisao;
  end if;
  if v_revisao is distinct from p_revisao then
    raise exception 'mudou_no_servidor' using errcode = 'P0001';
  end if;
  if not prancheta.lista_cabe(p_tatica -> 'variantes', 1, 20) then
    raise exception 'documento_invalido' using errcode = '22023';
  end if;
  -- As arquivadas contam.
  if v_revisao is null
    and (select count(*) from prancheta.tatica where equipe_id = p_equipe) >= 500
  then
    raise exception 'limite_atingido' using errcode = 'P0001';
  end if;

  insert into prancheta.tatica (equipe_id, id, origem, nome, tipo, sistema, texto, capa)
  values (
    p_equipe, v_id, p_tatica ->> 'origem', p_tatica ->> 'nome', p_tatica ->> 'tipo',
    p_tatica ->> 'sistema', p_tatica ->> 'texto', p_tatica -> 'capa'
  )
  on conflict (equipe_id, id) do update set
    origem = excluded.origem, nome = excluded.nome, tipo = excluded.tipo,
    sistema = excluded.sistema, texto = excluded.texto, capa = excluded.capa,
    revisao = excluded.revisao, mudada_em = excluded.mudada_em, mudada_por = excluded.mudada_por
  returning revisao into v_revisao;

  delete from prancheta.variante where equipe_id = p_equipe and tatica_id = v_id;
  insert into prancheta.variante (equipe_id, tatica_id, id, ordem, nome, quando_usar, desenho)
  select p_equipe, v_id, v.value ->> 'id', v.ordinality, v.value ->> 'nome',
    v.value ->> 'quandoUsar', v.value -> 'desenho'
  from json_array_elements(p_tatica -> 'variantes') with ordinality v;

  -- O que não voltaria igual não entra: um campo que o banco ainda não conhece sumiria sem
  -- ninguém ver.
  if prancheta.montar_tatica(p_equipe, v_id)::jsonb is distinct from p_tatica::jsonb
    or 1 <> (
      select count(distinct coalesce(v.desenho ->> 'parte', 'ataque'))
      from prancheta.variante v where v.equipe_id = p_equipe and v.tatica_id = v_id
    )
  then
    raise exception 'documento_invalido' using errcode = '22023';
  end if;
  return v_revisao;
end
$$;

-- Apaga de vez, com vídeos, áudios e estudos. Usada em treino, quem barra é o gatilho de
-- treino. A que já não existe conta como apagada: o pedido pode ser um reenvio.
create function prancheta.apagar_tatica(p_equipe uuid, p_id text, p_revisao uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_revisao uuid;
begin
  perform prancheta.abrir_edicao(p_equipe);

  select revisao into v_revisao from prancheta.tatica where equipe_id = p_equipe and id = p_id;
  if v_revisao is not null and v_revisao is distinct from p_revisao then
    raise exception 'mudou_no_servidor' using errcode = 'P0001';
  end if;
  delete from prancheta.tatica where equipe_id = p_equipe and id = p_id;
end
$$;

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

-- A única coluna concedida é arquivada_em.
create policy "dono e editor arquivam tática" on prancheta.tatica
for update to authenticated
using (prancheta.pode_editar(equipe_id));

create policy "membro vê as variantes" on prancheta.variante
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

create policy "membro vê os vídeos" on prancheta.video
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

create policy "dono e editor mexem nos vídeos" on prancheta.video
for all to authenticated
using (prancheta.pode_editar(equipe_id));

create policy "membro vê os áudios" on prancheta.audio
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

-- O arquivo tem de estar na pasta da equipe da tática.
create policy "dono e editor mexem nos áudios" on prancheta.audio
for all to authenticated
using (
  prancheta.pode_editar(equipe_id) and equipe_id = prancheta.equipe_do_audio(caminho)
);

create policy "cada um vê o próprio estudo, e quem treina vê todos" on prancheta.estudo
for select to authenticated
using (
  pessoa_id = (select prancheta.pessoa_atual())
  or prancheta.pode_editar(equipe_id)
);

-- A chave para membro já barraria quem é de fora, mas depois da chave para a tática: pela
-- diferença entre os dois erros, daria para descobrir se um id existe.
create policy "cada um marca o próprio estudo" on prancheta.estudo
for insert to authenticated
with check (
  pessoa_id = (select prancheta.pessoa_atual()) and prancheta.meu_papel(equipe_id) is not null
);

create policy "cada um desmarca o próprio estudo" on prancheta.estudo
for delete to authenticated
using (pessoa_id = (select prancheta.pessoa_atual()));

-- ---------------------------------------------------------------------------
-- Concessões
-- ---------------------------------------------------------------------------

-- Arquivar não muda a tática nem a revisão: não atrapalha quem a está editando.
grant select, update (arquivada_em) on prancheta.tatica to authenticated;

grant select on prancheta.variante to authenticated;

grant select, insert (equipe_id, tatica_id, url), update (url), delete
on prancheta.video to authenticated;

grant select, insert (equipe_id, tatica_id, caminho, duracao_segundos), delete
on prancheta.audio to authenticated;

grant select, insert (equipe_id, tatica_id, pessoa_id), delete
on prancheta.estudo to authenticated;

revoke execute on function
  prancheta.tem_texto(text),
  prancheta.tipo_valido(text),
  prancheta.ponto_valido(jsonb, numeric),
  prancheta.bola_valida(jsonb, jsonb, numeric),
  prancheta.passo_valido(jsonb, jsonb, numeric),
  prancheta.desenho_valido(json),
  prancheta.capa_valida(json),
  prancheta.equipe_do_audio(text),
  prancheta.limitar_anexos(),
  prancheta.montar_tatica(uuid, text),
  prancheta.ler_taticas(uuid),
  prancheta.abrir_edicao(uuid),
  prancheta.lista_cabe(json, integer, integer),
  prancheta.gravar_tatica(uuid, json, uuid),
  prancheta.apagar_tatica(uuid, text, uuid)
from public;
-- montar_tatica roda com a permissão de quem lê, e por isso quem lê precisa poder chamá-la. As
-- conferências, com a de quem grava direto: arquivar confere a linha da tática inteira, e áudio
-- confere o caminho.
grant execute on function
  prancheta.tem_texto(text),
  prancheta.tipo_valido(text),
  prancheta.capa_valida(json),
  prancheta.equipe_do_audio(text),
  prancheta.montar_tatica(uuid, text),
  prancheta.ler_taticas(uuid),
  prancheta.gravar_tatica(uuid, json, uuid),
  prancheta.apagar_tatica(uuid, text, uuid)
to authenticated;
