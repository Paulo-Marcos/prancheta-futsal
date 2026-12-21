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

testar("abrir o link de novo não gasta uso nem muda o papel", async (c) => {
  const token = await convidar(c, c.dono, "editor", { usos: 1 });
  for (const membro of [c.dono, c.atleta]) {
    assert.equal((await aceitar(membro, token)).linhas[0].equipe, c.azul.id);
  }
  assert.equal(await papelDe(c, c.dono), "dono");
  assert.equal(await papelDe(c, c.atleta), "atleta", "link de editor não promove quem já é atleta");
  assert.equal(await usosDoConvite(c), 0);
});
