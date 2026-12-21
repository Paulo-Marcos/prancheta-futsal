import assert from "node:assert/strict";
import { exigirErro, exigirRecusa, prepararBanco } from "./apoio/banco.mjs";
import { DESENHO, criarTatica } from "./apoio/taticas.mjs";

const { testar, testarPorAtor } = prepararBanco();
const MEMBROS = ["dono", "editor", "atleta"];
const TECNICOS = ["dono", "editor"];

// --- tática ----------------------------------------------------------------

testarPorAtor("ver tática", MEMBROS, async (c) => {
  await criarTatica(c.azul);
  return ["select * from prancheta.tatica where equipe_id = $1", [c.azul.id]];
});

testarPorAtor("criar tática", TECNICOS, (c) => [
  "insert into prancheta.tatica (equipe_id, nome, tipo) values ($1, 'Nova', 'Ataque')",
  [c.azul.id],
]);

testarPorAtor("editar tática", TECNICOS, async (c) => [
  "update prancheta.tatica set nome = 'Outra', texto = 'x' where id = $1",
  [await criarTatica(c.azul)],
]);

testarPorAtor("arquivar tática", TECNICOS, async (c) => [
  "update prancheta.tatica set arquivada_em = now() where id = $1",
  [await criarTatica(c.azul)],
]);

testarPorAtor("apagar tática", [], async (c) => [
  "delete from prancheta.tatica where id = $1",
  [await criarTatica(c.azul)],
]);

testar("tática arquivada volta", async (c) => {
  const tatica = await criarTatica(c.azul);
  const mudar = (valor) =>
    c.editor.pedir("update prancheta.tatica set arquivada_em = $2 where id = $1", [tatica, valor]);
  assert.equal((await mudar("2026-12-21")).afetadas, 1);
  assert.equal((await mudar(null)).afetadas, 1);
});

testar("a tática registra quem criou, sem deixar assinar por outro", async (c) => {
  const tatica = await criarTatica(c.azul);
  const [{ criada_por }] = await c.admin("select criada_por from prancheta.tatica where id = $1", [
    tatica,
  ]);
  assert.equal(criada_por, c.editor.id);
  await exigirRecusa(
    c.editor.pedir(
      `insert into prancheta.tatica (equipe_id, nome, tipo, criada_por)
       values ($1, 'X', 'Ataque', $2)`,
      [c.azul.id, c.dono.id],
    ),
  );
});

testar("editor de duas equipes não leva a tática de uma para a outra", async (c) => {
  await c.admin(
    "insert into prancheta.membro (equipe_id, pessoa_id, papel) values ($1, $2, 'editor')",
    [c.verde.id, c.editor.id],
  );
  const tatica = await criarTatica(c.azul);
  await exigirRecusa(
    c.editor.pedir("update prancheta.tatica set equipe_id = $1 where id = $2", [
      c.verde.id,
      tatica,
    ]),
  );
});

testar("excluir a conta de quem criou não apaga a tática da equipe", async (c) => {
  const tatica = await criarTatica(c.azul);
  await c.editor.pedir("select prancheta.excluir_conta()");
  const { linhas } = await c.atleta.pedir(
    "select nome, criada_por from prancheta.tatica where id = $1",
    [tatica],
  );
  assert.deepEqual(linhas, [{ nome: "Quebra", criada_por: null }]);
});

// --- o que vai dentro da tática -------------------------------------------

const FILHAS = {
  variante: {
    inserir: (tatica) => [
      `insert into prancheta.variante (tatica_id, nome, quando_usar, ordem, desenho)
       values ($1, 'Principal', 'Defesa em linha', 0, $2)`,
      [tatica, DESENHO],
    ],
    editar: "update prancheta.variante set nome = 'Outra' where tatica_id = $1",
  },
  video: {
    inserir: (tatica) => [
      "insert into prancheta.video (tatica_id, url) values ($1, 'https://exemplo.test/v')",
      [tatica],
    ],
    editar: "update prancheta.video set url = 'https://exemplo.test/w' where tatica_id = $1",
  },
  audio: {
    inserir: (tatica, c) => [
      "insert into prancheta.audio (tatica_id, caminho, duracao_segundos) values ($1, $2, 30)",
      [tatica, `${c.azul.id}/voz.m4a`],
    ],
  },
};

for (const [tabela, { inserir, editar }] of Object.entries(FILHAS)) {
  const comUma = async (c) => {
    const tatica = await criarTatica(c.azul);
    await c.editor.pedir(...inserir(tatica, c));
    return tatica;
  };
  testarPorAtor(`criar ${tabela}`, TECNICOS, async (c) => inserir(await criarTatica(c.azul), c));
  testarPorAtor(`ver ${tabela}`, MEMBROS, async (c) => [
    `select * from prancheta.${tabela} where tatica_id = $1`,
    [await comUma(c)],
  ]);
  testarPorAtor(`apagar ${tabela}`, TECNICOS, async (c) => [
    `delete from prancheta.${tabela} where tatica_id = $1`,
    [await comUma(c)],
  ]);
  if (editar) {
    testarPorAtor(`editar ${tabela}`, TECNICOS, async (c) => [editar, [await comUma(c)]]);
  }
}

testar("o desenho gravado volta igual", async (c) => {
  const tatica = await criarTatica(c.azul);
  await c.editor.pedir(...FILHAS.variante.inserir(tatica));
  const { linhas } = await c.atleta.pedir("select desenho from prancheta.variante");
  assert.deepEqual(linhas, [{ desenho: DESENHO }]);
});

testar("o banco recusa desenho que o app não saberia ler", async (c) => {
  const tatica = await criarTatica(c.azul);
  const { inicio, passos } = DESENHO;
  const ruins = {
    "sem versão": { inicio, passos },
    "versão desconhecida": { ...DESENHO, versao: 2 },
    "versão em texto": { ...DESENHO, versao: "1" },
    "sem início": { versao: 1, passos },
    "sem bola": { ...DESENHO, inicio: { pecas: inicio.pecas } },
    "peças em lista": { ...DESENHO, inicio: { ...inicio, pecas: [] } },
    "sem passos": { versao: 1, inicio },
    "passos fora de lista": { ...DESENHO, passos: {} },
    "passos demais": { ...DESENHO, passos: Array(31).fill(passos[0]) },
    "grande demais": { ...DESENHO, passos: [{ ...passos[0], texto: "a".repeat(70_000) }] },
    "não é objeto": [],
    nulo: "null",
  };
  for (const [caso, desenho] of Object.entries(ruins)) {
    await assert.rejects(
      c.editor.pedir(...FILHAS.variante.inserir(tatica).with(1, [tatica, desenho])),
      /variante_desenho_check/,
      caso,
    );
  }
});

testar("a maior jogada que o editor permite cabe no limite", async (c) => {
  const tatica = await criarTatica(c.azul);
  const ponto = [19.123456789012345, 39.123456789012345];
  const pecas = ["F", "D", "E", "P", "G", "X1", "X2", "X3", "X4", "GA"];
  const passo = {
    texto: "a".repeat(200),
    bola: ponto,
    movimentos: Object.fromEntries(pecas.map((p) => [p, { ate: ponto, via: ponto }])),
  };
  const maior = {
    versao: 1,
    inicio: { pecas: Object.fromEntries(pecas.map((p) => [p, ponto])), bola: "F" },
    passos: Array(30).fill(passo),
  };
  await c.editor.pedir(...FILHAS.variante.inserir(tatica).with(1, [tatica, maior]));
});

testar("vídeo só por https", async (c) => {
  const tatica = await criarTatica(c.azul);
  for (const url of ["http://a.test", "javascript:alert(1)", "https://", "https://a.test/ b", ""]) {
    await exigirErro(
      c.editor.pedir("insert into prancheta.video (tatica_id, url) values ($1, $2)", [tatica, url]),
      "video_url_check",
    );
  }
});

testar("o áudio não aponta para o arquivo de outra equipe", async (c) => {
  const tatica = await criarTatica(c.azul);
  const inserir = (caminho) =>
    c.editor.pedir(
      "insert into prancheta.audio (tatica_id, caminho, duracao_segundos) values ($1, $2, 30)",
      [tatica, caminho],
    );
  await exigirRecusa(inserir(`${c.verde.id}/voz.m4a`));
  for (const torto of [
    "voz.m4a",
    `${c.azul.id}/../${c.verde.id}/voz.m4a`,
    `${c.azul.id}/`,
    `${c.azul.id}/.`,
    `${c.azul.id}/..`,
    `${c.azul.id}/.oculto`,
  ]) {
    await exigirRecusa(inserir(torto));
  }
});

// --- estudo ----------------------------------------------------------------

const ESTUDAR =
  "insert into prancheta.estudo (tatica_id, equipe_id, pessoa_id) values ($1, $2, $3)";

for (const ator of MEMBROS) {
  testar(`marcar e desmarcar estudo: ${ator} pode`, async (c) => {
    const tatica = await criarTatica(c.azul);
    await c[ator].pedir(ESTUDAR, [tatica, c.azul.id, c[ator].id]);
    const { afetadas } = await c[ator].pedir("delete from prancheta.estudo where tatica_id = $1", [
      tatica,
    ]);
    assert.equal(afetadas, 1);
  });
}

testar("quem não é da equipe não marca estudo nela", async (c) => {
  const tatica = await criarTatica(c.azul);
  await exigirErro(
    c.estranho.pedir(ESTUDAR, [tatica, c.azul.id, c.estranho.id]),
    "estudo_equipe_id_pessoa_id_fkey",
  );
  // Dizer que a tática é da própria equipe também não passa.
  await exigirErro(
    c.estranho.pedir(ESTUDAR, [tatica, c.verde.id, c.estranho.id]),
    "estudo_tatica_id_equipe_id_fkey",
  );
  await exigirRecusa(c.anonimo.pedir(ESTUDAR, [tatica, c.azul.id, c.atleta.id]));
});

testar("ninguém marca nem desmarca pelo outro, nem o dono", async (c) => {
  const tatica = await criarTatica(c.azul);
  await exigirRecusa(c.dono.pedir(ESTUDAR, [tatica, c.azul.id, c.atleta.id]));
  await c.atleta.pedir(ESTUDAR, [tatica, c.azul.id, c.atleta.id]);
  await exigirRecusa(c.dono.pedir("delete from prancheta.estudo where tatica_id = $1", [tatica]));
});

testarPorAtor("ver quem estudou", TECNICOS, async (c) => {
  const tatica = await criarTatica(c.azul);
  await c.colega.pedir(ESTUDAR, [tatica, c.azul.id, c.colega.id]);
  return ["select * from prancheta.estudo where tatica_id = $1", [tatica]];
});

testar("o atleta vê o próprio estudo, e só ele", async (c) => {
  const tatica = await criarTatica(c.azul);
  for (const pessoa of [c.atleta, c.colega]) {
    await pessoa.pedir(ESTUDAR, [tatica, c.azul.id, pessoa.id]);
  }
  const { linhas } = await c.atleta.pedir("select pessoa_id from prancheta.estudo");
  assert.deepEqual(linhas, [{ pessoa_id: c.atleta.id }]);
});

testar("quem sai da equipe sai da lista de estudo", async (c) => {
  const tatica = await criarTatica(c.azul);
  await c.atleta.pedir(ESTUDAR, [tatica, c.azul.id, c.atleta.id]);
  await c.dono.pedir("delete from prancheta.membro where pessoa_id = $1", [c.atleta.id]);
  assert.deepEqual(await c.admin("select * from prancheta.estudo"), []);
});
