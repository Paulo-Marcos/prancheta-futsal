import assert from "node:assert/strict";
import { cadastrar } from "./apoio/cena.mjs";
import { exigirErro, exigirRecusa, prepararBanco } from "./apoio/banco.mjs";
import { gravarTatica, novaTatica } from "./apoio/conteudo.mjs";

const { testar, testarPorAtor } = prepararBanco();
const MEMBROS = ["dono", "editor", "atleta"];

const donosDe = async (c, equipe) =>
  (
    await c.admin(
      "select pessoa_id from prancheta.membro where equipe_id = $1 and papel = 'dono'",
      [equipe],
    )
  ).map((linha) => linha.pessoa_id);

const papelDe = async (c, pessoa) =>
  (
    await c.admin("select papel from prancheta.membro where equipe_id = $1 and pessoa_id = $2", [
      c.azul.id,
      pessoa.id,
    ])
  )[0]?.papel;

// --- perfil ----------------------------------------------------------------

testar("o primeiro login cria o perfil com nome e foto do Google", async (c) => {
  const [{ id }] = await c.admin(
    `insert into auth.users (email, raw_user_meta_data) values ('nova@exemplo.test',
       '{"full_name": "Nova Pessoa", "avatar_url": "https://exemplo.test/f.png"}') returning id`,
  );
  const perfis = await c.admin("select * from prancheta.perfil where id = $1", [id]);
  assert.deepEqual(perfis, [{ id, nome: "Nova Pessoa", foto: "https://exemplo.test/f.png" }]);
});

testar("dado estranho do provedor não impede a pessoa de entrar", async (c) => {
  const estranhos = [null, "{}", '{"full_name": "  ", "avatar_url": "javascript:alert(1)"}'];
  for (const [indice, dados] of estranhos.entries()) {
    const [{ id }] = await c.admin(
      "insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id",
      [`e${indice}@exemplo.test`, dados],
    );
    const [perfil] = await c.admin("select nome, foto from prancheta.perfil where id = $1", [id]);
    assert.deepEqual(perfil, { nome: "Sem nome", foto: null });
  }
  await c.admin("insert into auth.users (raw_user_meta_data) values ($1)", [
    JSON.stringify({ full_name: "a".repeat(500) }),
  ]);
});

testar("cada um vê o próprio perfil e o dos colegas, e só", async (c) => {
  const { linhas } = await c.atleta.pedir("select id from prancheta.perfil");
  const colegas = [c.dono, c.editor, c.atleta, c.colega].map((pessoa) => pessoa.id);
  assert.deepEqual(linhas.map((l) => l.id).sort(), colegas.sort());

  const sozinha = await cadastrar(c, "Sem equipe");
  const dela = await sozinha.pedir("select id from prancheta.perfil");
  assert.deepEqual(dela.linhas, [{ id: sozinha.id }]);
});

testar("o e-mail dos colegas não aparece em lugar nenhum", async (c) => {
  const colunas = await c.admin(
    `select table_name, column_name from information_schema.columns
     where table_schema = 'prancheta' and column_name ~* 'mail'`,
  );
  assert.deepEqual(colunas, []);
  await exigirRecusa(c.dono.pedir("select email from auth.users"));
});

testar("ninguém altera perfil, nem o próprio", async (c) => {
  await exigirRecusa(
    c.atleta.pedir("update prancheta.perfil set nome = 'x' where id = $1", [c.atleta.id]),
  );
});

// --- ver e gerir a equipe --------------------------------------------------

testarPorAtor("ver a equipe", MEMBROS, (c) => [
  "select * from prancheta.equipe where id = $1",
  [c.azul.id],
]);

testarPorAtor("ver os membros", MEMBROS, (c) => [
  "select * from prancheta.membro where equipe_id = $1",
  [c.azul.id],
]);

testarPorAtor("renomear a equipe", ["dono"], (c) => [
  "update prancheta.equipe set nome = 'Outro' where id = $1",
  [c.azul.id],
]);

testarPorAtor("excluir a equipe", ["dono"], (c) => [
  "delete from prancheta.equipe where id = $1",
  [c.azul.id],
]);

testarPorAtor("mudar o papel de alguém", ["dono"], (c) => [
  "select prancheta.mudar_papel($1, $2, 'editor')",
  [c.azul.id, c.colega.id],
]);

testarPorAtor("remover uma pessoa", ["dono"], (c) => [
  "delete from prancheta.membro where equipe_id = $1 and pessoa_id = $2",
  [c.azul.id, c.colega.id],
]);

testarPorAtor("transferir a posse", ["dono"], (c) => [
  "select prancheta.transferir_posse($1, $2)",
  [c.azul.id, c.colega.id],
]);

testar("quem não entrou não cria equipe", async (c) => {
  await exigirRecusa(c.anonimo.pedir("select prancheta.criar_equipe('Pirata')"));
});

testar("a equipe só nasce pela função, que põe o dono junto", async (c) => {
  await exigirRecusa(c.atleta.pedir("insert into prancheta.equipe (nome) values ('Sem dono')"));
  const { linhas } = await c.atleta.pedir("select prancheta.criar_equipe('Nova') as id");
  assert.deepEqual(await donosDe(c, linhas[0].id), [c.atleta.id]);
});

testar("editor e atleta saem da equipe quando quiserem", async (c) => {
  for (const pessoa of [c.editor, c.atleta]) {
    const { afetadas } = await pessoa.pedir(
      "delete from prancheta.membro where equipe_id = $1 and pessoa_id = $2",
      [c.azul.id, pessoa.id],
    );
    assert.equal(afetadas, 1);
    await exigirRecusa(pessoa.pedir("select * from prancheta.equipe where id = $1", [c.azul.id]));
  }
});

const POSICIONAR = `update prancheta.membro set posicao = $3
  where equipe_id = $1 and pessoa_id = $2`;

testarPorAtor("definir a posição de alguém", ["dono", "editor"], (c) => [
  POSICIONAR,
  [c.azul.id, c.colega.id, "P"],
]);

testar("o atleta não muda nem a própria posição", async (c) => {
  for (const posicao of ["F", "D", "E", "P", "G", null]) {
    const { afetadas } = await c.editor.pedir(POSICIONAR, [c.azul.id, c.atleta.id, posicao]);
    assert.equal(afetadas, 1);
    await exigirRecusa(c.atleta.pedir(POSICIONAR, [c.azul.id, c.atleta.id, "D"]));
  }
});

testar("editor só define posição na equipe em que é editor", async (c) => {
  await c.admin(
    "insert into prancheta.membro (equipe_id, pessoa_id, papel) values ($1, $2, 'atleta')",
    [c.verde.id, c.editor.id],
  );
  await exigirRecusa(c.editor.pedir(POSICIONAR, [c.verde.id, c.editor.id, "P"]));
});

// --- autopromoção ----------------------------------------------------------

testar("ninguém se promove", async (c) => {
  for (const pessoa of [c.atleta, c.editor, c.estranho]) {
    const alvo = [c.azul.id, pessoa.id];
    for (const papel of ["editor", "dono"]) {
      await exigirRecusa(
        pessoa.pedir("select prancheta.mudar_papel($1, $2, $3)", [...alvo, papel]),
      );
      await exigirRecusa(
        pessoa.pedir(
          "update prancheta.membro set papel = $3 where equipe_id = $1 and pessoa_id = $2",
          [...alvo, papel],
        ),
      );
    }
    await exigirRecusa(pessoa.pedir("select prancheta.transferir_posse($1, $2)", alvo));
  }
  assert.equal(await papelDe(c, c.atleta), "atleta");
  assert.equal(await papelDe(c, c.editor), "editor");
});

testar("ninguém se põe numa equipe por conta própria", async (c) => {
  await exigirRecusa(
    c.estranho.pedir(
      "insert into prancheta.membro (equipe_id, pessoa_id, papel) values ($1, $2, 'atleta')",
      [c.azul.id, c.estranho.id],
    ),
  );
});

// --- dono único ------------------------------------------------------------

testar("transferir troca os papéis e deixa um dono só", async (c) => {
  await c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.atleta.id]);
  assert.deepEqual(await donosDe(c, c.azul.id), [c.atleta.id]);
  assert.equal(await papelDe(c, c.dono), "editor");
  // Quem transferiu já não manda.
  await exigirRecusa(
    c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.dono.id]),
  );
});

testar("a posse só vai para quem é da equipe, e a falha não deixa rastro", async (c) => {
  await exigirErro(
    c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.estranho.id]),
    "pessoa_fora_da_equipe",
  );
  assert.deepEqual(await donosDe(c, c.azul.id), [c.dono.id]);
});

testar("transferir para si mesmo não muda nada", async (c) => {
  await c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.dono.id]);
  assert.deepEqual(await donosDe(c, c.azul.id), [c.dono.id]);
});

testar("o dono não sai, não se rebaixa nem apaga a conta sem transferir", async (c) => {
  const tentativas = [
    ["delete from prancheta.membro where equipe_id = $1 and pessoa_id = $2", c.dono.id],
    ["select prancheta.mudar_papel($1, $2, 'editor')", c.dono.id],
  ];
  for (const [sql, pessoa] of tentativas) {
    await exigirErro(c.dono.pedir(sql, [c.azul.id, pessoa]), "transfira_a_posse");
  }
  await exigirErro(c.dono.pedir("select prancheta.excluir_conta()"), "transfira_a_posse");
  assert.deepEqual(await donosDe(c, c.azul.id), [c.dono.id]);

  await c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.editor.id]);
  const saida = await c.dono.pedir(tentativas[0][0], [c.azul.id, c.dono.id]);
  assert.equal(saida.afetadas, 1);
});

testar("mudar papel não cria um segundo dono", async (c) => {
  await exigirErro(
    c.dono.pedir("select prancheta.mudar_papel($1, $2, 'dono')", [c.azul.id, c.editor.id]),
    "transfira_a_posse",
  );
  await exigirErro(
    c.dono.pedir("select prancheta.mudar_papel($1, $2, 'editor')", [c.azul.id, c.estranho.id]),
    "pessoa_fora_da_equipe",
  );
});

testar("nem por fora das permissões uma equipe fica com dois donos ou nenhum", async (c) => {
  const tentar = async (sql, parametros, trecho) => {
    await c.admin("savepoint fora");
    await exigirErro(c.admin(sql, parametros), trecho);
    await c.admin("rollback to fora");
  };
  await tentar(
    "update prancheta.membro set papel = 'dono' where equipe_id = $1",
    [c.azul.id],
    "so_um_dono",
  );
  await tentar(
    "update prancheta.membro set papel = 'atleta' where equipe_id = $1",
    [c.azul.id],
    "transfira_a_posse",
  );
  await tentar("delete from auth.users where id = $1", [c.dono.id], "transfira_a_posse");
  await tentar("insert into prancheta.equipe (nome) values ('Órfã')", [], "transfira_a_posse");
});

// --- conta -----------------------------------------------------------------

testar("excluir a conta apaga login, perfil e participação só de quem pediu", async (c) => {
  await c.atleta.pedir("select prancheta.excluir_conta()");
  const contar = async (sql) => (await c.admin(sql, [c.atleta.id]))[0].n;
  assert.equal(await contar("select count(*)::int n from auth.users where id = $1"), 0);
  assert.equal(await contar("select count(*)::int n from prancheta.perfil where id = $1"), 0);
  assert.equal(
    await contar("select count(*)::int n from prancheta.membro where pessoa_id = $1"),
    0,
  );
  assert.equal(await contar("select count(*)::int n from auth.users where id <> $1"), 7);
  await exigirRecusa(c.anonimo.pedir("select prancheta.excluir_conta()"));
});

const excluir = async (pessoa) =>
  (await pessoa.pedir("select prancheta.excluir_conta() as apagadas")).linhas[0].apagadas;

testar("a equipe em que a pessoa está sozinha vai junto, e o retorno diz quais", async (c) => {
  for (const nome of ["Só minha", "Areia"]) {
    await c.atleta.pedir("select prancheta.criar_equipe($1)", [nome]);
  }
  assert.deepEqual(await excluir(c.atleta), ["Areia", "Só minha"]);
  const restam = await c.admin("select nome from prancheta.equipe order by nome");
  assert.deepEqual(
    restam.map(({ nome }) => nome),
    ["Azul", "Verde"],
  );
  assert.deepEqual(await excluir(c.colega), []);
});

testar("dono de equipe com gente não exclui a conta, e nenhuma equipe some", async (c) => {
  await c.dono.pedir("select prancheta.criar_equipe('Só minha')");
  await exigirErro(excluir(c.dono), "transfira_a_posse");
  assert.equal((await c.admin("select * from prancheta.equipe")).length, 3);

  await c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.editor.id]);
  assert.deepEqual(await excluir(c.dono), ["Só minha"]);
  assert.deepEqual(await donosDe(c, c.azul.id), [c.editor.id]);
});

testar("estar sozinho numa equipe não apaga a de outra pessoa sozinha", async (c) => {
  await c.estranho.pedir("select prancheta.criar_equipe('Dela')");
  assert.deepEqual(await excluir(c.atleta), []);
  assert.equal((await c.admin("select * from prancheta.equipe where nome = 'Dela'")).length, 1);
});

testar("dono sozinho exclui a equipe, com o que há nela, e continua com a conta", async (c) => {
  const { linhas } = await c.dono.pedir("select prancheta.criar_equipe('Só minha') as id");
  const [{ id }] = linhas;
  await gravarTatica(c.dono, { id }, novaTatica());
  const { linhas: excluida } = await c.dono.pedir(
    "delete from prancheta.equipe where id = $1 returning id",
    [id],
  );
  assert.deepEqual(excluida, [{ id }]);
  for (const tabela of ["membro", "tatica", "variante"]) {
    assert.deepEqual(
      await c.admin(`select from prancheta.${tabela} where equipe_id = $1`, [id]),
      [],
    );
  }
  assert.deepEqual(await donosDe(c, c.azul.id), [c.dono.id]);
});

// --- tetos contra abuso ----------------------------------------------------

const criarEquipes = async (pessoa, quantas) => {
  for (let i = 0; i < quantas; i++) await pessoa.pedir("select prancheta.criar_equipe('Mais uma')");
};

testar(
  "cada pessoa é dona de no máximo 10 equipes, e as em que só participa não contam",
  async (c) => {
    await criarEquipes(c.dono, 9);
    await exigirErro(criarEquipes(c.dono, 1), "limite_atingido");
    await c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.atleta.id]);
    await criarEquipes(c.dono, 1);
  },
);

testar("também não se recebe a 11ª, e transferir para si mesmo no limite passa", async (c) => {
  await criarEquipes(c.atleta, 10);
  await exigirErro(
    c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.atleta.id]),
    "limite_atingido",
  );
  assert.deepEqual(await donosDe(c, c.azul.id), [c.dono.id]);
  await criarEquipes(c.dono, 9);
  await c.dono.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, c.dono.id]);
});

testar(
  "transferir confere o papel, depois se a pessoa é da equipe, e só então o teto",
  async (c) => {
    await criarEquipes(c.atleta, 10);
    await criarEquipes(c.estranho, 9);
    const transferir = (de, para) =>
      de.pedir("select prancheta.transferir_posse($1, $2)", [c.azul.id, para.id]);
    await exigirErro(transferir(c.editor, c.atleta), "sem_permissao");
    // De quem é de fora não se conta nem que está no teto.
    await exigirErro(transferir(c.dono, c.estranho), "pessoa_fora_da_equipe");
    await exigirErro(transferir(c.dono, c.atleta), "limite_atingido");
  },
);

testar("foto grande demais ou sem https vira sem foto, e a no limite fica", async (c) => {
  const url = (tamanho) => "https://exemplo.test/".padEnd(tamanho, "a");
  for (const [foto, esperada] of [
    [url(2048), url(2048)],
    [url(2049), null],
    ["http://exemplo.test/f.png", null],
  ]) {
    const [{ id }] = await c.admin(
      "insert into auth.users (raw_user_meta_data) values ($1) returning id",
      [JSON.stringify({ avatar_url: foto })],
    );
    assert.deepEqual(await c.admin("select foto from prancheta.perfil where id = $1", [id]), [
      { foto: esperada },
    ]);
  }
  await c.admin("savepoint fora");
  await exigirErro(c.admin("update prancheta.perfil set foto = $1", [url(2049)]), "foto_check");
  await c.admin("rollback to fora");
});
