import assert from "node:assert/strict";
import { cadastrar } from "./apoio/cena.mjs";
import { exigirErro, exigirRecusa, prepararBanco } from "./apoio/banco.mjs";

const { testar, testarPorAtor } = prepararBanco();

async function convidar(c, quem, papel = "atleta", { validade = "7 days", usos = 10 } = {}) {
  const { linhas } = await quem.pedir(
    "select prancheta.criar_convite($1, $2, now() + $3::interval, $4) as token",
    [c.azul.id, papel, validade, usos],
  );
  return linhas[0].token;
}

const aceitar = (pessoa, token) =>
  pessoa.pedir("select prancheta.aceitar_convite($1) as equipe", [token]);

const papelDe = async (c, pessoa) =>
  (
    await c.admin("select papel from prancheta.membro where equipe_id = $1 and pessoa_id = $2", [
      c.azul.id,
      pessoa.id,
    ])
  )[0]?.papel;

const usosDoConvite = async (c) => (await c.admin("select usos from prancheta.convite"))[0].usos;

// --- quem convida ----------------------------------------------------------

const CRIAR = "select prancheta.criar_convite($1, $2, now() + interval '1 day', 5)";

testarPorAtor("convidar atleta", ["dono", "editor"], (c) => [CRIAR, [c.azul.id, "atleta"]]);
testarPorAtor("convidar editor", ["dono"], (c) => [CRIAR, [c.azul.id, "editor"]]);
testarPorAtor("convidar dono", [], (c) => [CRIAR, [c.azul.id, "dono"]]);

testarPorAtor("ver os convites", ["dono", "editor"], async (c) => {
  await convidar(c, c.dono);
  return ["select id, papel, usos from prancheta.convite where equipe_id = $1", [c.azul.id]];
});

const REVOGAR = "update prancheta.convite set revogado_em = now() where equipe_id = $1";

testarPorAtor("revogar convite de atleta", ["dono", "editor"], async (c) => {
  await convidar(c, c.dono, "atleta");
  return [REVOGAR, [c.azul.id]];
});

testarPorAtor("revogar convite de editor", ["dono"], async (c) => {
  await convidar(c, c.dono, "editor");
  return [REVOGAR, [c.azul.id]];
});

testar("convite não se cria nem se afrouxa por fora da função", async (c) => {
  await convidar(c, c.dono);
  for (const sql of [
    `insert into prancheta.convite (equipe_id, token_hash, papel, expira_em, maximo_de_usos)
       values ($1, '\\x00', 'editor', now() + interval '1 day', 5)`,
    "update prancheta.convite set papel = 'editor' where equipe_id = $1",
    "update prancheta.convite set usos = 0 where equipe_id = $1",
    "update prancheta.convite set maximo_de_usos = 999 where equipe_id = $1",
    "update prancheta.convite set expira_em = 'infinity' where equipe_id = $1",
    "delete from prancheta.convite where equipe_id = $1",
  ]) {
    await exigirRecusa(c.dono.pedir(sql, [c.azul.id]));
  }
});

testar("convite nasce com validade futura e pelo menos um uso", async (c) => {
  await exigirErro(convidar(c, c.dono, "atleta", { validade: "-1 minute" }), "convite_vencido");
  await exigirErro(convidar(c, c.dono, "atleta", { usos: 0 }), "maximo_de_usos");
});

testar("convite vale no máximo 30 dias e 50 usos", async (c) => {
  await convidar(c, c.dono, "atleta", { validade: "30 days", usos: 50 });
  for (const demais of [{ validade: "30 days 1 minute" }, { validade: "infinity" }, { usos: 51 }]) {
    await exigirErro(convidar(c, c.dono, "atleta", demais), "convite_acima_do_limite");
  }
});

// --- token -----------------------------------------------------------------

testar("o banco guarda só o resumo do token, e nem o dono o lê", async (c) => {
  const token = await convidar(c, c.dono);
  assert.match(token, /^[0-9a-f]{64}$/);
  const [guardado] = await c.admin(
    `select convite::text as linha, token_hash = sha256(convert_to($1, 'UTF8')) as confere
     from prancheta.convite`,
    [token],
  );
  assert.equal(guardado.confere, true);
  assert.ok(!guardado.linha.includes(token));
  await exigirRecusa(c.dono.pedir("select token_hash from prancheta.convite"));
});

testar("cada convite tem o seu token", async (c) => {
  assert.notEqual(await convidar(c, c.dono), await convidar(c, c.dono));
});

// --- aceitar ---------------------------------------------------------------

testar("quem recebe o link entra com o papel do convite", async (c) => {
  for (const papel of ["atleta", "editor"]) {
    const pessoa = await cadastrar(c, "Convidada");
    const { linhas } = await aceitar(pessoa, await convidar(c, c.dono, papel));
    assert.equal(linhas[0].equipe, c.azul.id);
    assert.equal(await papelDe(c, pessoa), papel);
  }
});

testar("sem entrar no app não se aceita convite", async (c) => {
  const token = await convidar(c, c.dono);
  await exigirRecusa(aceitar(c.anonimo, token));
});

testar("token errado não diz nada além de inválido", async (c) => {
  const token = await convidar(c, c.dono);
  for (const palpite of ["", token.slice(1), token.toUpperCase(), null]) {
    await exigirErro(aceitar(c.estranho, palpite), "convite_invalido");
  }
  assert.equal(await papelDe(c, c.estranho), undefined);
});

testar("convite vencido não entra", async (c) => {
  const token = await convidar(c, c.dono);
  await c.admin("update prancheta.convite set expira_em = now() - interval '1 second'");
  await exigirErro(aceitar(c.estranho, token), "convite_vencido");
  assert.equal(await papelDe(c, c.estranho), undefined);
});

testar("convite revogado não entra, e a revogação não se desfaz", async (c) => {
  const token = await convidar(c, c.dono);
  await c.dono.pedir(REVOGAR, [c.azul.id]);
  await exigirErro(aceitar(c.estranho, token), "convite_revogado");

  await exigirRecusa(
    c.dono.pedir("update prancheta.convite set revogado_em = null where equipe_id = $1", [
      c.azul.id,
    ]),
  );
  await exigirErro(aceitar(c.estranho, token), "convite_revogado");
});

testar("convite esgotado não entra", async (c) => {
  const token = await convidar(c, c.dono, "atleta", { usos: 2 });
  await aceitar(await cadastrar(c, "Primeira"), token);
  await aceitar(await cadastrar(c, "Segunda"), token);
  await exigirErro(aceitar(c.estranho, token), "convite_esgotado");
  assert.equal(await papelDe(c, c.estranho), undefined);
  assert.equal(await usosDoConvite(c), 2);
});

testar("quem já é membro reabre o link sem gastar uso nem mudar de papel", async (c) => {
  const token = await convidar(c, c.dono, "editor", { usos: 1 });
  for (const membro of [c.dono, c.atleta]) {
    assert.equal((await aceitar(membro, token)).linhas[0].equipe, c.azul.id);
  }
  assert.equal(await papelDe(c, c.dono), "dono");
  assert.equal(await papelDe(c, c.atleta), "atleta", "link de editor não promove quem já é atleta");
  assert.equal(await usosDoConvite(c), 0);
});

// --- perder o papel e tentar voltar pelo link ------------------------------

const sair = (c, pessoa) => remover(c, pessoa, pessoa);

async function remover(c, quem, alvo) {
  const { afetadas } = await quem.pedir(
    "delete from prancheta.membro where equipe_id = $1 and pessoa_id = $2",
    [c.azul.id, alvo.id],
  );
  assert.equal(afetadas, 1);
}

const vivos = async (c, equipe = c.azul) =>
  (
    await c.admin(
      `select papel from prancheta.convite
       where equipe_id = $1 and revogado_em is null order by papel`,
      [equipe.id],
    )
  ).map((linha) => linha.papel);

testar("editor rebaixado não sai e volta como editor pelo link antigo", async (c) => {
  const token = await convidar(c, c.dono, "editor");
  const pessoa = await cadastrar(c, "Rebaixada");
  await aceitar(pessoa, token);
  await c.dono.pedir("select prancheta.mudar_papel($1, $2, 'atleta')", [c.azul.id, pessoa.id]);

  assert.equal((await aceitar(pessoa, token)).linhas[0].equipe, c.azul.id);
  assert.equal(await papelDe(c, pessoa), "atleta");
  await sair(c, pessoa);
  await exigirErro(aceitar(pessoa, token), "convite_revogado");
  assert.equal(await papelDe(c, pessoa), undefined);
});

testar("ex-dono removido não volta pelos links que criou", async (c) => {
  const links = [await convidar(c, c.dono, "editor"), await convidar(c, c.dono, "atleta")];
  await c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.colega.id]);
  await remover(c, c.colega, c.dono);
  for (const token of links) {
    await exigirErro(aceitar(c.dono, token), "convite_revogado");
  }
  assert.equal(await papelDe(c, c.dono), undefined);
});

testar("rebaixar e transferir revogam os links de editor, e só eles", async (c) => {
  const perdas = {
    rebaixar: ["select prancheta.mudar_papel($1, $2, 'atleta')", c.editor],
    transferir: ["select prancheta.transferir_posse($1, $2)", c.colega],
  };
  for (const [caso, [sql, alvo]] of Object.entries(perdas)) {
    await c.admin("savepoint caso");
    await convidar(c, c.dono, "editor");
    await convidar(c, c.dono, "atleta");
    await c.dono.pedir(sql, [c.azul.id, alvo.id]);
    assert.deepEqual(await vivos(c), ["atleta"], caso);
    await c.admin("rollback to caso");
  }
});

testar("remover alguém revoga todos os links da equipe, e nenhum da outra", async (c) => {
  await convidar(c, c.dono, "editor");
  const token = await convidar(c, c.dono, "atleta");
  await c.verde.dono.pedir(
    "select prancheta.criar_convite($1, 'atleta', now() + interval '1 day', 5)",
    [c.verde.id],
  );
  await remover(c, c.dono, c.atleta);
  assert.deepEqual(await vivos(c), []);
  assert.deepEqual(await vivos(c, c.verde), ["atleta"]);
  await exigirErro(aceitar(c.atleta, token), "convite_revogado");
});

testar("sair por vontade própria ou promover alguém não revoga nada", async (c) => {
  const token = await convidar(c, c.dono, "editor");
  await convidar(c, c.dono, "atleta");
  await sair(c, c.editor);
  await c.colega.pedir("select prancheta.excluir_conta()");
  await c.dono.pedir("select prancheta.mudar_papel($1, $2, 'editor')", [c.azul.id, c.atleta.id]);
  assert.deepEqual(await vivos(c), ["editor", "atleta"]);
  await aceitar(c.editor, token);
  assert.equal(await papelDe(c, c.editor), "editor");
});
