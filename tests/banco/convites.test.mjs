import assert from "node:assert/strict";
import { cadastrar } from "./apoio/cena.mjs";
import { exigirErro, exigirRecusa, prepararBanco } from "./apoio/banco.mjs";

const { testar, testarPorAtor } = prepararBanco();

async function convidar(c, quem, papel = "atleta", validade = "7 days") {
  const { linhas } = await quem.pedir(
    "select token from prancheta.criar_convite($1, $2, now() + $3::interval)",
    [c.azul.id, papel, validade],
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

const contar = async (c) =>
  (
    await c.admin("select count(*)::int as n from prancheta.membro where equipe_id = $1", [
      c.azul.id,
    ])
  )[0].n;

/** Põe gente na equipe até ela ter esse total. */
async function encher(c, total) {
  await c.admin(
    `with novas as (
       insert into auth.users (email)
       select 'cheia' || i || '@exemplo.test' from generate_series(1, $2::int) i returning id
     )
     insert into prancheta.membro (equipe_id, pessoa_id, papel) select $1, id, 'atleta' from novas`,
    [c.azul.id, total - (await contar(c))],
  );
}

// --- quem convida ----------------------------------------------------------

const CRIAR = "select * from prancheta.criar_convite($1, $2, now() + interval '1 day')";

testarPorAtor("convidar atleta", ["dono", "editor"], (c) => [CRIAR, [c.azul.id, "atleta"]]);
testarPorAtor("convidar editor", ["dono"], (c) => [CRIAR, [c.azul.id, "editor"]]);
testarPorAtor("convidar dono", [], (c) => [CRIAR, [c.azul.id, "dono"]]);

testarPorAtor("ver os convites", ["dono", "editor"], async (c) => {
  await convidar(c, c.dono);
  return ["select id, papel, criado_por from prancheta.convite where equipe_id = $1", [c.azul.id]];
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
    `insert into prancheta.convite (equipe_id, token_hash, papel, expira_em)
       values ($1, '\\x00', 'editor', now() + interval '1 day')`,
    "update prancheta.convite set papel = 'editor' where equipe_id = $1",
    "update prancheta.convite set criado_por = null where equipe_id = $1",
    "update prancheta.convite set expira_em = 'infinity' where equipe_id = $1",
    "delete from prancheta.convite where equipe_id = $1",
  ]) {
    await exigirRecusa(c.dono.pedir(sql, [c.azul.id]));
  }
});

testar("convite nasce com validade futura", async (c) => {
  await exigirErro(convidar(c, c.dono, "atleta", "-1 minute"), "convite_vencido");
});

testar("convite vale no máximo 30 dias", async (c) => {
  await convidar(c, c.dono, "atleta", "30 days");
  for (const demais of ["30 days 1 minute", "infinity"]) {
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

// --- ver antes de entrar ---------------------------------------------------

const ver = (quem, token) => quem.pedir("select * from prancheta.ver_convite($1)", [token]);

testar("quem abre o link vê quem chamou e a equipe, e nada mais, sem entrar no app", async (c) => {
  const token = await convidar(c, c.editor);
  for (const quem of [c.anonimo, c.estranho, c.atleta]) {
    const { linhas } = await ver(quem, token);
    assert.deepEqual(linhas, [{ convidou: "Editor", equipe: "Azul", papel: "atleta" }]);
  }
  assert.equal(await papelDe(c, c.estranho), undefined, "ver não é aceitar");
});

testar("link que não entra também não mostra nomes", async (c) => {
  const token = await convidar(c, c.dono);
  for (const palpite of ["", token.slice(1), token.toUpperCase(), null]) {
    await exigirErro(ver(c.anonimo, palpite), "convite_invalido");
  }
  const vencido = await convidar(c, c.dono);
  await c.admin(
    `update prancheta.convite set expira_em = now() - interval '1 second'
     where token_hash = sha256(convert_to($1, 'UTF8'))`,
    [vencido],
  );
  await exigirErro(ver(c.anonimo, vencido), "convite_vencido");
  await c.dono.pedir(REVOGAR, [c.azul.id]);
  await exigirErro(ver(c.anonimo, token), "convite_revogado");
});

testar("só o primeiro nome aparece no link; na equipe ele é inteiro", async (c) => {
  const token = await convidar(c, c.editor);
  const nomes = [
    ["  Maria\tda  Silva ", "Maria"],
    ["Zé", "Zé"],
    // O perfil sem nome do provedor: "Sem" não é nome de ninguém.
    ["Sem nome", null],
    // Espaços que o "\\s" do Postgres não conhece.
    ["Maria\u00a0Silva", "Maria"],
    ["\u202fMaria\u202fSilva", "Maria"],
    ["\u00a0\u202f\ufeff", null],
    // O provedor pode mandar o e-mail no lugar do nome.
    ["pessoa@exemplo.test", null],
    ["Maria pessoa@exemplo.test", null],
  ];
  for (const [nome, convidou] of nomes) {
    await c.admin("update prancheta.perfil set nome = $2 where id = $1", [c.editor.id, nome]);
    assert.deepEqual((await ver(c.anonimo, token)).linhas, [
      { convidou, equipe: "Azul", papel: "atleta" },
    ]);
    const { linhas } = await c.atleta.pedir("select nome from prancheta.perfil where id = $1", [
      c.editor.id,
    ]);
    assert.deepEqual(linhas, [{ nome }]);
  }
});

testar("o link diz com que papel se entra, e é com ele que se entra", async (c) => {
  for (const [papel, pessoa] of [
    ["atleta", c.estranho],
    ["editor", c.verde.atleta],
  ]) {
    const token = await convidar(c, c.dono, papel);
    assert.equal((await ver(c.anonimo, token)).linhas[0].papel, papel);
    await aceitar(pessoa, token);
    const [membro] = await c.admin(
      "select papel from prancheta.membro where equipe_id = $1 and pessoa_id = $2",
      [c.azul.id, pessoa.id],
    );
    assert.deepEqual(membro, { papel });
  }
});

testar("criar devolve o id, que cancela aquele link e nenhum outro", async (c) => {
  const criar = async () => (await c.dono.pedir(CRIAR, [c.azul.id, "atleta"])).linhas;
  const [cancelado, ...resto] = await criar();
  assert.deepEqual(resto, []);
  assert.deepEqual(Object.keys(cancelado), ["id", "token"]);
  const [outro] = await criar();
  const { afetadas } = await c.dono.pedir(
    "update prancheta.convite set revogado_em = now() where id = $1",
    [cancelado.id],
  );
  assert.equal(afetadas, 1);
  await exigirErro(aceitar(c.estranho, cancelado.token), "convite_revogado");
  await aceitar(c.estranho, outro.token);
});

testar("convite sem autor ainda diz a equipe", async (c) => {
  const token = await convidar(c, c.dono);
  await c.admin("update prancheta.convite set criado_por = null");
  assert.deepEqual((await ver(c.anonimo, token)).linhas, [
    { convidou: null, equipe: "Azul", papel: "atleta" },
  ]);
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

testar("o mesmo link serve enquanto há vaga, até 50 pessoas com o dono", async (c) => {
  const token = await convidar(c, c.dono);
  await encher(c, 48);
  await aceitar(await cadastrar(c, "Penúltima"), token);
  await aceitar(await cadastrar(c, "Última"), token);
  await exigirErro(aceitar(c.estranho, token), "equipe_cheia");
  await exigirErro(aceitar(c.estranho, await convidar(c, c.dono, "editor")), "equipe_cheia");
  assert.equal(await papelDe(c, c.estranho), undefined);
  assert.equal(await contar(c), 50);
});

testar("quem sai abre vaga, e o limite é de cada equipe", async (c) => {
  const token = await convidar(c, c.dono);
  await encher(c, 50);
  await sair(c, c.colega);
  await aceitar(c.estranho, token);
  await exigirErro(aceitar(c.colega, token), "equipe_cheia");

  const { linhas } = await c.verde.dono.pedir(CRIAR, [c.verde.id, "atleta"]);
  await aceitar(c.colega, linhas[0].token);
});

testar("quem já é membro reabre o link sem mudar de papel, com a equipe cheia", async (c) => {
  const token = await convidar(c, c.dono, "editor");
  await encher(c, 50);
  for (const membro of [c.dono, c.atleta]) {
    assert.equal((await aceitar(membro, token)).linhas[0].equipe, c.azul.id);
  }
  assert.equal(await papelDe(c, c.dono), "dono");
  assert.equal(await papelDe(c, c.atleta), "atleta", "link de editor não promove quem já é atleta");
  assert.equal(await contar(c), 50);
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

testar(
  "rebaixar e transferir revogam os links de editor, e não os de atleta do dono",
  async (c) => {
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
  },
);

testar("remover alguém revoga todos os links da equipe, e nenhum da outra", async (c) => {
  await convidar(c, c.dono, "editor");
  const token = await convidar(c, c.dono, "atleta");
  await c.verde.dono.pedir(
    "select prancheta.criar_convite($1, 'atleta', now() + interval '1 day')",
    [c.verde.id],
  );
  await remover(c, c.dono, c.atleta);
  assert.deepEqual(await vivos(c), []);
  assert.deepEqual(await vivos(c, c.verde), ["atleta"]);
  await exigirErro(aceitar(c.atleta, token), "convite_revogado");
});

testar("quem deixa de poder convidar não deixa link vivo, e os dos outros ficam", async (c) => {
  const perdas = {
    rebaixado: () =>
      c.dono.pedir("select prancheta.mudar_papel($1, $2, 'atleta')", [c.azul.id, c.editor.id]),
    "saiu por conta própria": () => sair(c, c.editor),
    "excluiu a conta": () => c.editor.pedir("select prancheta.excluir_conta()"),
  };
  for (const [caso, perder] of Object.entries(perdas)) {
    await c.admin("savepoint caso");
    const dele = await convidar(c, c.editor);
    const doDono = await convidar(c, c.dono);
    await c.admin(
      "insert into prancheta.membro (equipe_id, pessoa_id, papel) values ($1, $2, 'editor')",
      [c.verde.id, c.editor.id],
    );
    const { linhas } = await c.editor.pedir(CRIAR, [c.verde.id, "atleta"]);
    await perder();
    await exigirErro(aceitar(c.estranho, dele), "convite_revogado");
    await aceitar(c.estranho, doDono);
    // Na outra equipe ele continua editor, a não ser que tenha excluído a conta.
    const naVerde = aceitar(c.atleta, linhas[0].token);
    if (caso === "excluiu a conta") await exigirErro(naVerde, "convite_revogado");
    else await naVerde;
    await c.admin("rollback to caso");
  }
});

testar("quem transfere a posse vira editor, e os links de atleta dele continuam", async (c) => {
  const token = await convidar(c, c.dono);
  await c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.colega.id]);
  await aceitar(c.estranho, token);
});

testar("sair por vontade própria ou promover alguém não revoga os links dos outros", async (c) => {
  const token = await convidar(c, c.dono, "editor");
  await convidar(c, c.dono, "atleta");
  await sair(c, c.editor);
  await c.colega.pedir("select prancheta.excluir_conta()");
  await c.dono.pedir("select prancheta.mudar_papel($1, $2, 'editor')", [c.azul.id, c.atleta.id]);
  assert.deepEqual(await vivos(c), ["editor", "atleta"]);
  await aceitar(c.editor, token);
  assert.equal(await papelDe(c, c.editor), "editor");
});
