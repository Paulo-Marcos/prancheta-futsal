-- Pessoas, equipes e papéis.
--
-- Convenções de todas as migrações deste schema:
--   * RLS ligada em toda tabela, e concessão só do que o app usa, coluna a coluna.
--     O que não foi concedido é negado antes de qualquer política.
--   * Quem não entrou (anon) só alcança uma função, ver_convite, e nenhuma tabela: a
--     equipe de exemplo mora no app.
--   * Função "security definer" tem search_path vazio e confere a permissão sozinha.
--   * Tabela em que se muda uma coluna direto tem o gatilho so_muda, se mudar as outras fizer
--     estrago: segura até um "grant all" dado por engano no painel.
--   * Erro que a tela precisa explicar tem código estável na mensagem
--     (ex.: transfira_a_posse); a lista está em supabase/README.md.

create schema prancheta;
-- Enxergar o schema não dá acesso a nada dentro dele; sem isto, ver_convite não responde.
grant usage on schema prancheta to authenticated, anon;

-- Do maior para o menor poder: a migração de convites compara nesta ordem.
create type prancheta.papel as enum ('dono', 'editor', 'atleta');
create type prancheta.posicao as enum ('F', 'D', 'E', 'P', 'G');

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------

-- Única tabela que conhece o login. O e-mail fica só em auth.users: cada um lê o
-- seu pela própria sessão, e nenhum colega de equipe o alcança por aqui.
create table prancheta.perfil (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null check (nome ~ '\S' and char_length(nome) <= 120),
  foto text check (foto ~ '^https://\S+$' and char_length(foto) <= 2048)
);

create table prancheta.equipe (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (nome ~ '\S' and char_length(nome) <= 80)
);

create table prancheta.membro (
  equipe_id uuid not null references prancheta.equipe (id) on delete cascade,
  pessoa_id uuid not null references prancheta.perfil (id) on delete cascade,
  papel prancheta.papel not null,
  posicao prancheta.posicao,
  primary key (equipe_id, pessoa_id)
);
create index membro_por_pessoa on prancheta.membro (pessoa_id);

-- No máximo um dono. O "no mínimo um" é o gatilho um_dono_por_equipe, abaixo.
create unique index so_um_dono on prancheta.membro (equipe_id) where papel = 'dono';

-- ---------------------------------------------------------------------------
-- Quem é, e o que é na equipe
-- ---------------------------------------------------------------------------

-- Único ponto que lê a sessão do Supabase.
create function prancheta.pessoa_atual() returns uuid
language sql stable set search_path = ''
as $$ select auth.uid() $$;

-- "security definer" porque a política de membro consulta membro: com a permissão
-- de quem chama, a política chamaria a si mesma sem fim. Só revela o próprio papel.
create function prancheta.meu_papel(p_equipe uuid) returns prancheta.papel
language sql stable security definer set search_path = ''
as $$
  select m.papel from prancheta.membro m
  where m.equipe_id = p_equipe and m.pessoa_id = prancheta.pessoa_atual()
$$;

-- Dono e editor criam e editam táticas e treinos, e definem posições. Nunca devolve nulo.
create function prancheta.pode_editar(p_equipe uuid) returns boolean
language sql stable set search_path = ''
as $$ select coalesce(prancheta.meu_papel(p_equipe) in ('dono', 'editor'), false) $$;

-- Recebe o nome da única coluna que o app muda direto. A concessão já diz isso, mas uma
-- página de ajuda do Supabase manda dar todas, e aí um editor promoveria quem quisesse.
-- Com a permissão de quem chama, de propósito: dentro das funções quem muda é o dono do
-- banco, e o gatilho não se mete.
create function prancheta.so_muda() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and to_jsonb(new) - tg_argv[0] is distinct from to_jsonb(old) - tg_argv[0]
  then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger so_muda_posicao before update on prancheta.membro
for each row execute function prancheta.so_muda('posicao');

-- ---------------------------------------------------------------------------
-- Perfil nasce com o login
-- ---------------------------------------------------------------------------

-- Os dados vêm do provedor e um valor estranho não pode impedir a pessoa de entrar:
-- o que não couber na tabela vira o padrão.
create function prancheta.criar_perfil() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_nome text := left(coalesce(new.raw_user_meta_data ->> 'full_name',
                               new.raw_user_meta_data ->> 'name', ''), 120);
  v_foto text := coalesce(new.raw_user_meta_data ->> 'avatar_url',
                          new.raw_user_meta_data ->> 'picture');
begin
  insert into prancheta.perfil (id, nome, foto) values (
    new.id,
    case when v_nome ~ '\S' then v_nome else 'Sem nome' end,
    case when v_foto ~ '^https://\S+$' and char_length(v_foto) <= 2048 then v_foto end
  );
  return new;
end
$$;

create trigger prancheta_criar_perfil after insert on auth.users
for each row execute function prancheta.criar_perfil();

-- ---------------------------------------------------------------------------
-- Toda equipe tem dono
-- ---------------------------------------------------------------------------

-- Vale para sair, ser removido, mudar de papel e apagar a conta, inclusive pelo painel do
-- Supabase. Não segura um administrador que adie as restrições de propósito.
-- "security definer" porque quem acabou de sair já não enxerga a equipe.
create function prancheta.exigir_dono() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_equipe uuid;
begin
  if tg_table_name = 'equipe' then
    v_equipe := new.id;
  else
    v_equipe := coalesce(new.equipe_id, old.equipe_id);
  end if;

  if exists (select from prancheta.equipe e where e.id = v_equipe)
     and not exists (
       select from prancheta.membro m where m.equipe_id = v_equipe and m.papel = 'dono'
     )
  then
    raise exception 'transfira_a_posse' using errcode = 'P0001';
  end if;
  return null;
end
$$;

-- Imediato por padrão, para o erro voltar no próprio comando. Só quem precisa de
-- dois passos (criar a equipe, transferir a posse) adia a conferência.
create constraint trigger um_dono_por_equipe after insert on prancheta.equipe
deferrable initially immediate
for each row execute function prancheta.exigir_dono();

create constraint trigger um_dono_por_equipe after update or delete on prancheta.membro
deferrable initially immediate
for each row execute function prancheta.exigir_dono();

-- ---------------------------------------------------------------------------
-- Ações que mexem em papel: só por função, porque ninguém tem concessão de escrever
-- em membro.papel nem de inserir em membro.
-- ---------------------------------------------------------------------------

-- Dono de no máximo 10 equipes, sem contar a que está em jogo. Trava o perfil: quem cria ou
-- recebe duas ao mesmo tempo passa aqui uma de cada vez.
create function prancheta.exigir_vaga_de_dono(p_pessoa uuid, p_equipe uuid) returns void
language plpgsql set search_path = ''
as $$
begin
  perform from prancheta.perfil where id = p_pessoa for no key update;
  if (
    select count(*) from prancheta.membro
    where pessoa_id = p_pessoa and papel = 'dono' and equipe_id is distinct from p_equipe
  ) >= 10
  then
    raise exception 'limite_atingido' using errcode = 'P0001';
  end if;
end
$$;

create function prancheta.criar_equipe(p_nome text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_equipe uuid;
begin
  perform prancheta.exigir_vaga_de_dono(prancheta.pessoa_atual(), null);

  set constraints prancheta.um_dono_por_equipe deferred;
  insert into prancheta.equipe (nome) values (p_nome) returning id into v_equipe;
  insert into prancheta.membro (equipe_id, pessoa_id, papel)
  values (v_equipe, prancheta.pessoa_atual(), 'dono');
  set constraints prancheta.um_dono_por_equipe immediate;
  return v_equipe;
end
$$;

create function prancheta.mudar_papel(p_equipe uuid, p_pessoa uuid, p_papel prancheta.papel)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if prancheta.meu_papel(p_equipe) is distinct from 'dono' then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  if p_papel = 'dono' then
    raise exception 'transfira_a_posse' using errcode = 'P0001';
  end if;

  update prancheta.membro set papel = p_papel
  where equipe_id = p_equipe and pessoa_id = p_pessoa;
  if not found then
    raise exception 'pessoa_fora_da_equipe' using errcode = 'P0001';
  end if;
end
$$;

-- Quem transfere continua na equipe, como editor, e daí pode sair.
create function prancheta.transferir_posse(p_equipe uuid, p_novo_dono uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if prancheta.meu_papel(p_equipe) is distinct from 'dono' then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  -- Antes do teto, que falaria das equipes de quem nem é desta. Quem sair daqui até o fim cai
  -- na mesma recusa, lá embaixo.
  if not exists (
    select from prancheta.membro where equipe_id = p_equipe and pessoa_id = p_novo_dono
  ) then
    raise exception 'pessoa_fora_da_equipe' using errcode = 'P0001';
  end if;
  -- Antes das linhas de membro, na mesma ordem em que a exclusão de uma conta as alcança.
  perform prancheta.exigir_vaga_de_dono(p_novo_dono, p_equipe);

  set constraints prancheta.um_dono_por_equipe deferred;

  -- As duas linhas de uma vez, e sempre na mesma ordem: quem as disputa espera aqui, antes
  -- de qualquer mudança, em vez de cada um segurar uma e esperar a outra.
  perform from prancheta.membro
  where equipe_id = p_equipe and pessoa_id in (prancheta.pessoa_atual(), p_novo_dono)
  order by pessoa_id
  for update;

  -- De duas transferências ao mesmo tempo, a segunda já não encontra um dono.
  update prancheta.membro set papel = 'editor'
  where equipe_id = p_equipe and pessoa_id = prancheta.pessoa_atual() and papel = 'dono';
  if not found then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;

  update prancheta.membro set papel = 'dono'
  where equipe_id = p_equipe and pessoa_id = p_novo_dono;
  if not found then
    raise exception 'pessoa_fora_da_equipe' using errcode = 'P0001';
  end if;

  set constraints prancheta.um_dono_por_equipe immediate;
end
$$;

-- Apaga o login, e com ele perfil, participações e estudos. O que a pessoa criou é da
-- equipe e fica. A equipe em que ela está sozinha vai junto, e o nome volta no retorno;
-- a que tem mais gente barra tudo, pelo gatilho um_dono_por_equipe.
create function prancheta.excluir_conta() returns text[]
language plpgsql security definer set search_path = ''
as $$
declare
  v_apagadas text[];
begin
  -- Quem transfere uma equipe para esta pessoa também trava o perfil dela antes do resto.
  perform from prancheta.perfil where id = prancheta.pessoa_atual() for no key update;
  -- Quem aceita convite trava a mesma linha: ninguém entra entre a contagem e a exclusão.
  perform from prancheta.equipe
  where id in (
    select equipe_id from prancheta.membro
    where pessoa_id = prancheta.pessoa_atual() and papel = 'dono'
  )
  order by id
  for update;

  with apagadas as (
    delete from prancheta.equipe e
    where e.id in (
        select equipe_id from prancheta.membro where pessoa_id = prancheta.pessoa_atual()
      )
      and (select count(*) from prancheta.membro m where m.equipe_id = e.id) = 1
    returning e.nome
  )
  select coalesce(array_agg(nome order by nome), '{}') into v_apagadas from apagadas;

  -- Sai das equipes antes de o perfil sumir: é assim que os links que ela criou caem, porque
  -- depois já não há como saber que eram dela.
  delete from prancheta.membro where pessoa_id = prancheta.pessoa_atual();
  delete from auth.users where id = prancheta.pessoa_atual();
  return v_apagadas;
end
$$;

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------

alter table prancheta.perfil enable row level security;
alter table prancheta.equipe enable row level security;
alter table prancheta.membro enable row level security;

-- A consulta a membro já passa pela política de membro: só acha colega de equipe.
create policy "vê o próprio perfil e o dos colegas" on prancheta.perfil
for select to authenticated
using (
  id = (select prancheta.pessoa_atual())
  or exists (select from prancheta.membro m where m.pessoa_id = perfil.id)
);

create policy "membro vê a equipe" on prancheta.equipe
for select to authenticated
using (prancheta.meu_papel(id) is not null);

create policy "dono renomeia a equipe" on prancheta.equipe
for update to authenticated
using (prancheta.meu_papel(id) = 'dono');

create policy "dono exclui a equipe" on prancheta.equipe
for delete to authenticated
using (prancheta.meu_papel(id) = 'dono');

create policy "membro vê os membros" on prancheta.membro
for select to authenticated
using (prancheta.meu_papel(equipe_id) is not null);

-- A única coluna concedida é posicao. "Eu sou", no app, é outra coisa: fica no aparelho.
create policy "dono e editor definem a posição" on prancheta.membro
for update to authenticated
using (prancheta.pode_editar(equipe_id));

create policy "dono remove, e cada um pode sair" on prancheta.membro
for delete to authenticated
using (
  prancheta.meu_papel(equipe_id) = 'dono'
  or pessoa_id = (select prancheta.pessoa_atual())
);

-- ---------------------------------------------------------------------------
-- Concessões
-- ---------------------------------------------------------------------------

grant select on prancheta.perfil to authenticated;
grant select, delete, update (nome) on prancheta.equipe to authenticated;
grant select, delete, update (posicao) on prancheta.membro to authenticated;

-- O Postgres dá execução a todos em função nova; aqui ela é dada uma a uma.
revoke execute on all functions in schema prancheta from public;
grant execute on function
  prancheta.pessoa_atual(),
  prancheta.meu_papel(uuid),
  prancheta.pode_editar(uuid),
  prancheta.criar_equipe(text),
  prancheta.mudar_papel(uuid, uuid, prancheta.papel),
  prancheta.transferir_posse(uuid, uuid),
  prancheta.excluir_conta()
to authenticated;
