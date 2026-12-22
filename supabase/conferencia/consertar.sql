-- Devolve as concessões do schema prancheta ao que as migrações deram, quando conferir.sql
-- acusar diferença. Não mexe em nenhum dado, e pode rodar quantas vezes quiser.
revoke all on schema prancheta from public, anon, authenticated, service_role;
revoke all on all tables in schema prancheta from public, anon, authenticated, service_role;
revoke all on all sequences in schema prancheta from public, anon, authenticated, service_role;
revoke all on all routines in schema prancheta from public, anon, authenticated, service_role;
alter default privileges in schema prancheta
  revoke all on tables from public, anon, authenticated, service_role;
alter default privileges in schema prancheta
  revoke all on sequences from public, anon, authenticated, service_role;
alter default privileges in schema prancheta
  revoke all on routines from public, anon, authenticated, service_role;

grant usage on schema prancheta to authenticated, anon;

grant select on prancheta.perfil to authenticated;

grant select, delete, update (nome) on prancheta.equipe to authenticated;

grant select, delete, update (posicao) on prancheta.membro to authenticated;

grant execute on function
  prancheta.pessoa_atual(),
  prancheta.meu_papel(uuid),
  prancheta.pode_editar(uuid),
  prancheta.criar_equipe(text),
  prancheta.mudar_papel(uuid, uuid, prancheta.papel),
  prancheta.transferir_posse(uuid, uuid),
  prancheta.excluir_conta()
to authenticated;

grant
  select (id, equipe_id, papel, expira_em, revogado_em, criado_por),
  update (revogado_em)
on prancheta.convite to authenticated;

grant execute on function
  prancheta.pode_convidar(uuid, prancheta.papel),
  prancheta.criar_convite(uuid, prancheta.papel, timestamptz),
  prancheta.aceitar_convite(text)
to authenticated;

grant execute on function prancheta.ver_convite(text) to authenticated, anon;

grant select, update (arquivada_em) on prancheta.tatica to authenticated;

grant select on prancheta.variante to authenticated;

grant select, insert (equipe_id, tatica_id, url), update (url), delete
on prancheta.video to authenticated;

grant select, insert (equipe_id, tatica_id, caminho, duracao_segundos), delete
on prancheta.audio to authenticated;

grant select, insert (equipe_id, tatica_id, pessoa_id), delete
on prancheta.estudo to authenticated;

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

grant select on prancheta.treino, prancheta.item_treino to authenticated;

grant execute on function
  prancheta.montar_treino(uuid, text),
  prancheta.ler_treinos(uuid),
  prancheta.gravar_treino(uuid, json, uuid)
to authenticated;
