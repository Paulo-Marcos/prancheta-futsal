// O storage aqui é uma imitação: prova a lógica das políticas, não o serviço de arquivos.
import assert from "node:assert/strict";
import { exigirRecusa, prepararBanco } from "./apoio/banco.mjs";

const { testar, testarPorAtor } = prepararBanco();

const ENVIAR = "insert into storage.objects (bucket_id, name) values ('prancheta-audio', $1)";
const enviar = (pessoa, equipe) => pessoa.pedir(ENVIAR, [`${equipe}/voz.m4a`]);

testar("o bucket é privado e só aceita áudio", async (c) => {
  const buckets = await c.admin("select id, public, allowed_mime_types from storage.buckets");
  assert.deepEqual(buckets, [
    { id: "prancheta-audio", public: false, allowed_mime_types: ["audio/*"] },
  ]);
});

testarPorAtor("enviar áudio", ["dono", "editor"], (c) => [ENVIAR, [`${c.azul.id}/voz.m4a`]]);

testarPorAtor("ouvir áudio", ["dono", "editor", "atleta"], async (c) => {
  await enviar(c.editor, c.azul.id);
  return ["select name from storage.objects where name like $1", [`${c.azul.id}/%`]];
});

testarPorAtor("apagar áudio", ["dono", "editor"], async (c) => {
  await enviar(c.editor, c.azul.id);
  return ["delete from storage.objects where name like $1", [`${c.azul.id}/%`]];
});

testar("nome fora do formato ou outro bucket não passa", async (c) => {
  const { id } = c.azul;
  for (const nome of ["voz.m4a", "x/voz.m4a", `/${id}/voz.m4a`, `${id}/a/b.m4a`, `${id}/..`]) {
    await exigirRecusa(c.dono.pedir(ENVIAR, [nome]));
  }
  await c.admin("insert into storage.buckets (id, name) values ('outro', 'outro')");
  await exigirRecusa(
    c.dono.pedir("insert into storage.objects (bucket_id, name) values ('outro', $1)", [
      `${c.azul.id}/voz.m4a`,
    ]),
  );
});

testar("áudio gravado não se renomeia para outra equipe", async (c) => {
  await enviar(c.editor, c.azul.id);
  await exigirRecusa(
    c.editor.pedir("update storage.objects set name = $1", [`${c.verde.id}/voz.m4a`]),
  );
});
