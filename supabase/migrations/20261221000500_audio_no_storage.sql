-- Arquivos de áudio. Fica numa migração à parte porque o schema storage só existe no
-- Supabase: em outro provedor, esta é a única que não se aplica.
--
-- Caminho do arquivo: "<equipe>/<arquivo>", o mesmo de prancheta.audio.caminho.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('prancheta-audio', 'prancheta-audio', false, 10485760, array['audio/*']);

create policy "prancheta: membro ouve os áudios da equipe" on storage.objects
for select to authenticated
using (
  bucket_id = 'prancheta-audio'
  and prancheta.meu_papel(prancheta.equipe_do_audio(name)) is not null
);

create policy "prancheta: dono e editor enviam áudio" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'prancheta-audio'
  and prancheta.pode_editar(prancheta.equipe_do_audio(name))
);

-- Sem política de atualização: trocar o áudio é enviar outro arquivo.
create policy "prancheta: dono e editor apagam áudio" on storage.objects
for delete to authenticated
using (
  bucket_id = 'prancheta-audio'
  and prancheta.pode_editar(prancheta.equipe_do_audio(name))
);
