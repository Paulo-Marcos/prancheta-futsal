import assert from "node:assert/strict";
import { exigirErro, exigirRecusa, prepararBanco } from "./apoio/banco.mjs";
import {
  gravarTatica,
  lerTaticas,
  novaTatica,
  novoId,
  pedidoDeTatica,
  porTatica,
  porTreino,
} from "./apoio/conteudo.mjs";
import {
  COMPLETA,
  LIMITES,
  MAXIMO_DE_PASSOS,
  PECAS,
  TAMANHO_DO_TIPO,
  lerTatica,
  problemasDoDesenho,
} from "./apoio/dominio.mjs";

const { testar, testarPorAtor } = prepararBanco();
const MEMBROS = ["dono", "editor", "atleta"];
const TECNICOS = ["dono", "editor"];

const porNaVerde = (c, pessoa) =>
  c.admin("insert into prancheta.membro (equipe_id, pessoa_id, papel) values ($1, $2, 'editor')", [
    c.verde.id,
    pessoa.id,
  ]);

const linhaDe = async (c, id, equipe = c.azul) =>
  (
    await c.admin("select * from prancheta.tatica where equipe_id = $1 and id = $2", [
      equipe.id,
      id,
    ])
  )[0];

// --- tática ----------------------------------------------------------------

testarPorAtor("ver tática", MEMBROS, async (c) => {
  await porTatica(c.azul);
  return ["select * from prancheta.tatica where equipe_id = $1", [c.azul.id]];
});

testarPorAtor("ler as táticas da equipe", MEMBROS, async (c) => {
  await porTatica(c.azul);
  return ["select * from prancheta.ler_taticas($1)", [c.azul.id]];
});

testarPorAtor("montar uma tática", MEMBROS, async (c) => [
  "select from prancheta.montar_tatica($1, $2) m where m is not null",
  [c.azul.id, await porTatica(c.azul)],
]);

testarPorAtor("criar tática", TECNICOS, (c) => pedidoDeTatica(c.azul, novaTatica()));

testarPorAtor("editar tática", TECNICOS, async (c) => {
  const tatica = novaTatica();
  const revisao = await gravarTatica(c.editor, c.azul, tatica);
  return pedidoDeTatica(c.azul, { ...tatica, nome: "Outra", texto: "x" }, revisao);
});

testarPorAtor("arquivar tática", TECNICOS, async (c) => [
  "update prancheta.tatica set arquivada_em = now() where equipe_id = $1 and id = $2",
  [c.azul.id, await porTatica(c.azul)],
]);

const APAGAR = "select prancheta.apagar_tatica($1, $2, $3)";

testarPorAtor("apagar tática que nenhum treino usa", TECNICOS, async (c) => {
  const tatica = novaTatica();
  return [APAGAR, [c.azul.id, tatica.id, await gravarTatica(c.editor, c.azul, tatica)]];
});

testar("tática e variante não se gravam nem se apagam por fora das funções", async (c) => {
  await porTatica(c.azul, COMPLETA);
  for (const sql of [
    `insert into prancheta.tatica (equipe_id, id, nome, tipo, capa)
       values ($1, 'nova', 'Nova', 'Rotação', '{"passo": 0, "canto": [0, 0]}')`,
    "update prancheta.tatica set nome = 'Outra' where equipe_id = $1",
    "update prancheta.tatica set revisao = gen_random_uuid() where equipe_id = $1",
    "delete from prancheta.tatica where equipe_id = $1",
    `insert into prancheta.variante (equipe_id, tatica_id, id, ordem, nome, quando_usar, desenho)
       select equipe_id, tatica_id, 'outra', 3, nome, '', desenho from prancheta.variante
       where equipe_id = $1 limit 1`,
    "update prancheta.variante set nome = 'Outra' where equipe_id = $1",
    "delete from prancheta.variante where equipe_id = $1",
  ]) {
    await exigirRecusa(c.dono.pedir(sql, [c.azul.id]));
  }
});

testarPorAtor("ver variante", MEMBROS, async (c) => {
  await porTatica(c.azul);
  return ["select * from prancheta.variante where equipe_id = $1", [c.azul.id]];
});

testar("tática arquivada volta, e arquivar não atrapalha quem está editando", async (c) => {
  const tatica = novaTatica();
  const revisao = await gravarTatica(c.editor, c.azul, tatica);
  const mudar = (valor) => c.dono.pedir("update prancheta.tatica set arquivada_em = $1", [valor]);
  assert.equal((await mudar("2026-12-21")).afetadas, 1);
  assert.notEqual((await lerTaticas(c.atleta, c.azul))[0].arquivada_em, null);
  await gravarTatica(c.editor, c.azul, { ...tatica, nome: "Outra" }, revisao);
  assert.notEqual((await linhaDe(c, tatica.id)).arquivada_em, null, "editar não desarquiva");
  assert.equal((await mudar(null)).afetadas, 1);
});

testar("a tática registra quem criou e quem mudou por último", async (c) => {
  const tatica = novaTatica();
  const revisao = await gravarTatica(c.editor, c.azul, tatica);
  assert.equal((await linhaDe(c, tatica.id)).mudada_por, c.editor.id);
  await c.admin("update prancheta.tatica set mudada_em = '2026-01-01'");

  await gravarTatica(c.dono, c.azul, { ...tatica, nome: "Outra" }, revisao);
  const { criada_por, mudada_por, mudada_em } = await linhaDe(c, tatica.id);
  assert.deepEqual([criada_por, mudada_por], [c.editor.id, c.dono.id]);
  assert.ok(mudada_em > new Date("2026-01-02"));
});

testar("a tática registra quem criou, sem deixar assinar por outro", async (c) => {
  const assinada = { ...novaTatica(), criada_por: c.dono.id };
  await exigirErro(gravarTatica(c.editor, c.azul, assinada), "documento_invalido");
  await porTatica(c.azul);
  await exigirRecusa(c.editor.pedir("update prancheta.tatica set criada_por = $1", [c.dono.id]));
});

testar("editor de duas equipes não leva a tática de uma para a outra", async (c) => {
  await porNaVerde(c, c.editor);
  const tatica = await porTatica(c.azul);
  await exigirRecusa(
    c.editor.pedir("update prancheta.tatica set equipe_id = $1 where id = $2", [
      c.verde.id,
      tatica,
    ]),
  );
});

testar("excluir a conta de quem criou não apaga a tática da equipe", async (c) => {
  const tatica = await porTatica(c.azul);
  await c.editor.pedir("select prancheta.excluir_conta()");
  const { linhas } = await c.atleta.pedir(
    "select nome, criada_por, mudada_por from prancheta.tatica where id = $1",
    [tatica],
  );
  assert.deepEqual(linhas, [{ nome: "Quebra", criada_por: null, mudada_por: null }]);
});

// --- o id é do aparelho ----------------------------------------------------

testar("a mesma tática cabe em duas equipes, e mudar uma não mexe na outra", async (c) => {
  const daVerde = await gravarTatica(c.verde.editor, c.verde, COMPLETA);
  await gravarTatica(c.editor, c.azul, COMPLETA);
  await gravarTatica(c.verde.editor, c.verde, { ...COMPLETA, nome: "Outra" }, daVerde);
  assert.deepEqual((await lerTaticas(c.atleta, c.azul))[0].tatica, COMPLETA);
  assert.equal((await lerTaticas(c.verde.atleta, c.verde))[0].tatica.nome, "Outra");
});

testar("o id de outra equipe não diz se existe", async (c) => {
  const daAzul = novaTatica();
  const revisao = await gravarTatica(c.editor, c.azul, daAzul);
  for (const tatica of [daAzul, novaTatica()]) {
    // Na equipe alheia, a recusa é a mesma. Na própria, é um id novo como outro qualquer.
    await exigirErro(gravarTatica(c.estranho, c.azul, tatica), "sem_permissao");
    await exigirErro(c.estranho.pedir(APAGAR, [c.azul.id, tatica.id, revisao]), "sem_permissao");
    await gravarTatica(c.estranho, c.verde, tatica);
  }
});

testar("id fora do formato do aparelho não entra", async (c) => {
  for (const id of ["", "Maiuscula", "a b", "../x", "a--b", "-a", "a_b", "ação", "a".repeat(41)]) {
    await exigirErro(gravarTatica(c.editor, c.azul, novaTatica({ id })), "id_do_aparelho");
  }
  await exigirErro(gravarTatica(c.editor, c.azul, novaTatica({ id: undefined })), "null value");
  await gravarTatica(c.editor, c.azul, novaTatica({ id: "a".repeat(40) }));
});

// --- ninguém sobrescreve o outro -------------------------------------------

testar("quem edita uma versão antiga é avisado, e nada muda", async (c) => {
  const tatica = novaTatica();
  const primeira = await gravarTatica(c.editor, c.azul, tatica);
  const doDono = { ...tatica, nome: "Do dono" };
  const segunda = await gravarTatica(c.dono, c.azul, doDono, primeira);
  assert.notEqual(segunda, primeira);

  const doEditor = { ...tatica, nome: "Do editor" };
  for (const revisao of [primeira, null, "00000000-0000-4000-8000-000000000000"]) {
    await exigirErro(gravarTatica(c.editor, c.azul, doEditor, revisao), "mudou_no_servidor");
  }
  assert.deepEqual((await lerTaticas(c.atleta, c.azul))[0].tatica, doDono);
  await gravarTatica(c.editor, c.azul, doEditor, segunda);
});

testar("mudar só a variante também conta como mudança", async (c) => {
  const primeira = await gravarTatica(c.editor, c.azul, COMPLETA);
  const outra = structuredClone(COMPLETA);
  outra.variantes[1].desenho.inicio.pecas.X4 = [2, 2];
  await gravarTatica(c.dono, c.azul, outra, primeira);
  await exigirErro(
    gravarTatica(c.editor, c.azul, { ...COMPLETA, nome: "Outra" }, primeira),
    "mudou_no_servidor",
  );
});

testar("mandar de novo o que já está gravado é sucesso, e não mexe em nada", async (c) => {
  const revisao = await gravarTatica(c.editor, c.azul, COMPLETA);
  const antes = await linhaDe(c, COMPLETA.id);
  assert.equal(await gravarTatica(c.editor, c.azul, COMPLETA), revisao, "criar");
  assert.equal(await gravarTatica(c.dono, c.azul, COMPLETA, revisao), revisao, "sem mudar nada");
  assert.deepEqual(await linhaDe(c, COMPLETA.id), antes);

  // A edição chegou, a resposta se perdeu, e o app repete com a revisão de antes.
  const editada = { ...COMPLETA, nome: "Outra" };
  const nova = await gravarTatica(c.editor, c.azul, editada, revisao);
  assert.equal(await gravarTatica(c.editor, c.azul, editada, revisao), nova);
});

testar("mudar só a ordem das peças é uma mudança, e fica guardada", async (c) => {
  const revisao = await gravarTatica(c.editor, c.azul, COMPLETA);
  const outra = structuredClone(COMPLETA);
  const { inicio } = outra.variantes[0].desenho;
  inicio.pecas = Object.fromEntries(Object.entries(inicio.pecas).reverse());
  const nova = await gravarTatica(c.editor, c.azul, outra, revisao);
  assert.notEqual(nova, revisao);
  const [{ tatica }] = await lerTaticas(c.atleta, c.azul);
  assert.equal(JSON.stringify(tatica.variantes), JSON.stringify(outra.variantes));

  // Fora do desenho, a ordem das chaves não diz nada, nem na capa: é a mesma tática.
  const { capa, ...resto } = outra;
  const mesma = { capa: { canto: capa.canto, passo: capa.passo }, ...resto };
  assert.equal(await gravarTatica(c.editor, c.azul, mesma, nova), nova);
  const cantoTrocado = { ...outra, capa: { ...capa, canto: [...capa.canto].reverse() } };
  assert.notEqual(await gravarTatica(c.editor, c.azul, cantoTrocado, nova), nova);
});

testar("criar com um id que já existe, mas diferente, é recusado", async (c) => {
  await gravarTatica(c.editor, c.azul, COMPLETA);
  await exigirErro(
    gravarTatica(c.editor, c.azul, { ...COMPLETA, nome: "Outra" }),
    "mudou_no_servidor",
  );
});

testar("editar a que foi apagada não a traz de volta, nem depois de recriada", async (c) => {
  const tatica = novaTatica();
  const revisao = await gravarTatica(c.editor, c.azul, tatica);
  await c.dono.pedir(APAGAR, [c.azul.id, tatica.id, revisao]);
  const editada = { ...tatica, nome: "Outra" };
  await exigirErro(gravarTatica(c.editor, c.azul, editada, revisao), "mudou_no_servidor");
  await gravarTatica(c.dono, c.azul, tatica);
  await exigirErro(gravarTatica(c.editor, c.azul, editada, revisao), "mudou_no_servidor");
});

testar("tirar uma variante e trocar a ordem fica como foi mandado", async (c) => {
  const revisao = await gravarTatica(c.editor, c.azul, COMPLETA);
  const [principal, outra] = COMPLETA.variantes;
  const trocada = { ...COMPLETA, variantes: [outra, principal] };
  const segunda = await gravarTatica(c.editor, c.azul, trocada, revisao);
  assert.deepEqual((await lerTaticas(c.atleta, c.azul))[0].tatica, trocada);
  await gravarTatica(c.editor, c.azul, { ...COMPLETA, variantes: [outra] }, segunda);
  assert.deepEqual((await lerTaticas(c.atleta, c.azul))[0].tatica.variantes, [outra]);
});

// --- apagar ----------------------------------------------------------------

testar("apagar leva variantes, vídeos e estudos, e repetir o pedido não falha", async (c) => {
  const revisao = await gravarTatica(c.editor, c.azul, COMPLETA);
  const alvo = [c.azul.id, COMPLETA.id];
  await c.editor.pedir(...FILHAS.video.inserir(COMPLETA.id, c));
  await c.atleta.pedir(ESTUDAR, [...alvo, c.atleta.id]);
  await c.editor.pedir(APAGAR, [...alvo, revisao]);
  for (const tabela of ["tatica", "variante", "video", "estudo"]) {
    assert.deepEqual(await c.admin(`select * from prancheta.${tabela}`), [], tabela);
  }
  await c.editor.pedir(APAGAR, [...alvo, revisao]);
});

testar("não se apaga a que mudou depois que a pessoa a viu", async (c) => {
  const tatica = novaTatica();
  const primeira = await gravarTatica(c.editor, c.azul, tatica);
  await gravarTatica(c.dono, c.azul, { ...tatica, nome: "Outra" }, primeira);
  for (const revisao of [primeira, null]) {
    await exigirErro(c.editor.pedir(APAGAR, [c.azul.id, tatica.id, revisao]), "mudou_no_servidor");
  }
  assert.ok(await linhaDe(c, tatica.id));
});

testar("tática usada em treino não se apaga, nem se ele foi cancelado", async (c) => {
  for (const cancelado of [undefined, true]) {
    const { tatica } = await porTreino(c.azul, { cancelado });
    const { revisao } = await linhaDe(c, tatica.id);
    await exigirErro(
      c.dono.pedir(APAGAR, [c.azul.id, tatica.id, revisao]),
      "tatica_usada_em_treino",
    );
  }
});

testar("treino de outra equipe não segura a tática desta", async (c) => {
  const { tatica } = await porTreino(c.verde);
  const revisao = await gravarTatica(c.editor, c.azul, tatica);
  await c.editor.pedir(APAGAR, [c.azul.id, tatica.id, revisao]);
  assert.equal(await linhaDe(c, tatica.id), undefined);
  assert.ok(await linhaDe(c, tatica.id, c.verde));
});

testar("uma equipe tem no máximo 500 táticas, e editar no limite ainda passa", async (c) => {
  const revisao = await gravarTatica(c.editor, c.azul, COMPLETA);
  await c.admin(
    `insert into prancheta.tatica (equipe_id, id, nome, tipo, capa, arquivada_em)
     select $1, 'a' || i, 'X', 'X', '{"passo":0,"canto":[0,0]}', now()
     from generate_series(1, 498) i`,
    [c.azul.id],
  );
  await gravarTatica(c.editor, c.azul, novaTatica());
  await exigirErro(gravarTatica(c.editor, c.azul, novaTatica()), "limite_atingido");
  await gravarTatica(c.verde.editor, c.verde, novaTatica());
  const editada = { ...COMPLETA, nome: "Outra" };
  const nova = await gravarTatica(c.editor, c.azul, editada, revisao);
  assert.equal(await gravarTatica(c.editor, c.azul, editada), nova, "reenviar também");
});

// --- vídeo e áudio ---------------------------------------------------------

const FILHAS = {
  video: {
    inserir: (tatica, c) => [
      `insert into prancheta.video (equipe_id, tatica_id, url)
       values ($1, $2, 'https://exemplo.test/v')`,
      [c.azul.id, tatica],
    ],
    editar: "update prancheta.video set url = 'https://exemplo.test/w' where tatica_id = $1",
  },
  audio: {
    inserir: (tatica, c) => [
      `insert into prancheta.audio (equipe_id, tatica_id, caminho, duracao_segundos)
       values ($1, $2, $3, 30)`,
      [c.azul.id, tatica, `${c.azul.id}/voz.m4a`],
    ],
  },
};

for (const [tabela, { inserir, editar }] of Object.entries(FILHAS)) {
  const comUma = async (c) => {
    const tatica = await porTatica(c.azul);
    await c.editor.pedir(...inserir(tatica, c));
    return tatica;
  };
  testarPorAtor(`criar ${tabela}`, TECNICOS, async (c) => inserir(await porTatica(c.azul), c));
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

testar("vídeo e áudio só entram em tática da própria equipe", async (c) => {
  await porNaVerde(c, c.editor);
  const deFora = await porTatica(c.verde);
  await exigirErro(c.editor.pedir(...FILHAS.video.inserir(deFora, c)), "video_equipe_id_tatica_id");
  await exigirErro(c.editor.pedir(...FILHAS.audio.inserir(deFora, c)), "audio_equipe_id_tatica_id");
});

for (const [tabela, { inserir }] of Object.entries(FILHAS)) {
  testar(`cada tática tem no máximo 20 em ${tabela}`, async (c) => {
    const [cheia, outra] = [await porTatica(c.azul), await porTatica(c.azul)];
    const por = (quem, tatica, i) => {
      const [sql, parametros] = inserir(tatica, c);
      const caminho = tabela === "audio" ? [`${c.azul.id}/${tatica}-${i}.m4a`] : [];
      return quem.pedir(sql, [...parametros.slice(0, 2), ...caminho]);
    };
    for (let i = 0; i < 20; i++) await por(c.editor, cheia, i);
    await exigirErro(por(c.dono, cheia, 20), "limite_atingido");
    await por(c.editor, outra, 0);
    // Quem é de fora recebe a mesma recusa de sempre: não descobre que está cheia.
    await exigirRecusa(por(c.estranho, cheia, 21));
  });
}

testar("o endereço do vídeo tem no máximo 2048 letras", async (c) => {
  const [sql, [equipe, tatica]] = FILHAS.video.inserir(await porTatica(c.azul), c);
  const por = (tamanho) =>
    c.editor.pedir(sql.replace("'https://exemplo.test/v'", "$3"), [
      equipe,
      tatica,
      "https://exemplo.test/".padEnd(tamanho, "a"),
    ]);
  await por(2048);
  await exigirErro(por(2049), "video_url_check");
});

testar("áudio: duração de verdade, caminho de até 200 letras e nunca repetido", async (c) => {
  const [sql, [equipe, tatica]] = FILHAS.audio.inserir(await porTatica(c.azul), c);
  const por = (caminho, segundos = 30) =>
    c.editor.pedir(sql.replace("30", "$4"), [equipe, tatica, caminho, segundos]);
  const comTamanho = (tamanho) => `${c.azul.id}/`.padEnd(tamanho, "a");
  await por(comTamanho(200), 1);
  await exigirErro(por(comTamanho(201)), "audio_caminho_check");
  await exigirErro(por(`${c.azul.id}/b.m4a`, 0), "audio_duracao_segundos_check");
  await exigirErro(por(comTamanho(200)), "audio_caminho_key");
});

testar("vídeo só por https", async (c) => {
  const tatica = await porTatica(c.azul);
  for (const url of ["http://a.test", "javascript:alert(1)", "https://", "https://a.test/ b", ""]) {
    await exigirErro(
      c.editor.pedir(
        "insert into prancheta.video (equipe_id, tatica_id, url) values ($1, $2, $3)",
        [c.azul.id, tatica, url],
      ),
      "video_url_check",
    );
  }
});

testar("o áudio não aponta para o arquivo de outra equipe", async (c) => {
  const tatica = await porTatica(c.azul);
  const inserir = (caminho) => {
    const [sql, [equipe]] = FILHAS.audio.inserir(tatica, c);
    return c.editor.pedir(sql, [equipe, tatica, caminho]);
  };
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

// --- o que o app não saberia ler -------------------------------------------

const DESENHO = COMPLETA.variantes[0].desenho;
const [PASSO] = DESENHO.passos;
const comDesenho = (desenho) => ({
  ...COMPLETA,
  variantes: [{ ...COMPLETA.variantes[0], desenho }],
});
const comInicio = (inicio) => ({ ...DESENHO, inicio: { ...DESENHO.inicio, ...inicio } });
const comPasso = (passo) => ({ ...DESENHO, passos: [{ ...PASSO, ...passo }] });
const semCampo = (objeto, campo) =>
  Object.fromEntries(Object.entries(objeto).filter(([chave]) => chave !== campo));

const DESENHOS_RUINS = {
  "sem versão": semCampo(DESENHO, "versao"),
  "versão desconhecida": { ...DESENHO, versao: 2 },
  "versão em texto": { ...DESENHO, versao: "1" },
  "sem início": semCampo(DESENHO, "inicio"),
  "sem bola": { ...DESENHO, inicio: { pecas: DESENHO.inicio.pecas } },
  "peças em lista": comInicio({ pecas: [] }),
  "sem passos": semCampo(DESENHO, "passos"),
  "passos fora de lista": { ...DESENHO, passos: {} },
  "passos demais": { ...DESENHO, passos: Array(MAXIMO_DE_PASSOS + 1).fill(PASSO) },
  "não é objeto": [],
  nulo: null,
  texto: "desenho",
  "parte desconhecida": { ...DESENHO, parte: "meio" },
  "parte nula": { ...DESENHO, parte: null },
  "defesa com peça no ataque": { ...DESENHO, parte: "defesa" },
  "defesa com bola no ataque": {
    versao: 1,
    parte: "defesa",
    inicio: { pecas: { F: [10, 30] }, bola: [10, 18.4] },
    passos: [],
  },
  "peça desconhecida": comInicio({ pecas: { ...DESENHO.inicio.pecas, Z: [1, 1] } }),
  "peça fora da quadra": comInicio({ pecas: { ...DESENHO.inicio.pecas, F: [21.51, 1] } }),
  "peça atrás do gol": comInicio({ pecas: { ...DESENHO.inicio.pecas, F: [1, -1.51] } }),
  "peça sem lugar": comInicio({ pecas: { ...DESENHO.inicio.pecas, F: null } }),
  "ponto de três medidas": comInicio({ pecas: { ...DESENHO.inicio.pecas, F: [1, 1, 1] } }),
  "ponto em texto": comInicio({ pecas: { ...DESENHO.inicio.pecas, F: ["1", 1] } }),
  "bola com quem não está": comInicio({ bola: "X1" }),
  "bola nula": comInicio({ bola: null }),
  "passo nulo": { ...DESENHO, passos: [null] },
  "passo sem texto": { ...DESENHO, passos: [semCampo(PASSO, "texto")] },
  "passo sem movimentos": { ...DESENHO, passos: [semCampo(PASSO, "movimentos")] },
  "passo sem bola": { ...DESENHO, passos: [semCampo(PASSO, "bola")] },
  "move quem não está": comPasso({ movimentos: { X1: { ate: [1, 1] } } }),
  "movimento sem destino": comPasso({ movimentos: { F: {} } }),
  "movimento nulo": comPasso({ movimentos: { F: null } }),
  "curva fora da quadra": comPasso({ movimentos: { F: { ate: [1, 1], via: [1, 99] } } }),
  "curva nula": comPasso({ movimentos: { F: { ate: [1, 1], via: null } } }),
  "bloqueio de goleiro": comPasso({ bloqueio: "G" }),
  "bloqueio nulo": comPasso({ bloqueio: null }),
  "bloqueio de quem não está": {
    versao: 1,
    inicio: { pecas: { F: [1, 1] }, bola: "F" },
    passos: [{ texto: "", movimentos: {}, bola: "F", bloqueio: "P" }],
  },
};

testar("o banco recusa todo desenho que o app não saberia ler", async (c) => {
  for (const [caso, desenho] of Object.entries(DESENHOS_RUINS)) {
    assert.notDeepEqual(problemasDoDesenho(desenho), [], `${caso}: o app leria`);
    await assert.rejects(
      gravarTatica(c.editor, c.azul, comDesenho(desenho)),
      /variante_desenho_check|null value in column "desenho"/,
      caso,
    );
  }
});

testar("o banco aceita os extremos que o app aceita", async (c) => {
  const extremos = {
    "cantos da quadra": comInicio({
      pecas: { ...DESENHO.inicio.pecas, F: [-1.5, -1.5], G: [21.5, 41.5] },
    }),
    "ataque dito por extenso": { ...DESENHO, parte: "ataque" },
    "defesa na linha": {
      versao: 1,
      parte: "defesa",
      inicio: { pecas: { F: [10, 18.5] }, bola: [10, 18.5] },
      passos: [],
    },
    "ninguém em quadra": { versao: 1, inicio: { pecas: {}, bola: [1, 1] }, passos: [] },
  };
  for (const [caso, desenho] of Object.entries(extremos)) {
    assert.deepEqual(problemasDoDesenho(desenho), [], caso);
    await gravarTatica(c.editor, c.azul, { ...comDesenho(desenho), id: novoId() });
  }
});

const [PRINCIPAL, OUTRA] = COMPLETA.variantes;
const TATICAS_RUINS = {
  "sem nome": { ...COMPLETA, nome: undefined },
  "nome em branco": { ...COMPLETA, nome: " \u00a0\t" },
  "nome que é número": { ...COMPLETA, nome: 7 },
  "sem tipo": { ...COMPLETA, tipo: undefined },
  "tipo com espaço na ponta": { ...COMPLETA, tipo: "Rotação " },
  "tipo com dois espaços": { ...COMPLETA, tipo: "Bola  parada" },
  "tipo com quebra de linha": { ...COMPLETA, tipo: "Bola\nparada" },
  "tipo com espaço que não quebra": { ...COMPLETA, tipo: "Bola\u00a0parada" },
  "tipo longo": { ...COMPLETA, tipo: "t".repeat(TAMANHO_DO_TIPO + 1) },
  "sistema nulo": { ...COMPLETA, sistema: null },
  "sem capa": { ...COMPLETA, capa: undefined },
  "capa sem canto": { ...COMPLETA, capa: { passo: 1 } },
  "capa em meio passo": { ...COMPLETA, capa: { passo: 0.5, canto: [0, 0] } },
  "canto em texto": { ...COMPLETA, capa: { passo: 0, canto: ["0", 0] } },
  "canto de três medidas": { ...COMPLETA, capa: { passo: 0, canto: [0, 0, 0] } },
  "sem variante": { ...COMPLETA, variantes: [] },
  "variantes fora de lista": { ...COMPLETA, variantes: {} },
  "variante sem nome": { ...COMPLETA, variantes: [{ ...PRINCIPAL, nome: "" }] },
  "variante sem id": { ...COMPLETA, variantes: [semCampo(PRINCIPAL, "id")] },
  "variante sem quando usar": { ...COMPLETA, variantes: [semCampo(PRINCIPAL, "quandoUsar")] },
  "duas com o mesmo id": { ...COMPLETA, variantes: [PRINCIPAL, { ...OUTRA, id: PRINCIPAL.id }] },
  "partes diferentes": {
    ...COMPLETA,
    variantes: [PRINCIPAL, { ...OUTRA, desenho: { ...OUTRA.desenho, parte: "inteira" } }],
  },
};

testar("o banco recusa toda tática que o app não saberia ler", async (c) => {
  for (const [caso, tatica] of Object.entries(TATICAS_RUINS)) {
    assert.throws(() => lerTatica(JSON.parse(JSON.stringify(tatica))), undefined, caso);
    await assert.rejects(gravarTatica(c.editor, c.azul, tatica), undefined, caso);
  }
  await exigirErro(gravarTatica(c.editor, c.azul, null), "documento_invalido");
  assert.deepEqual(await lerTaticas(c.editor, c.azul), []);
});

testar("a capa vai até o último passo e pouco além da quadra", async (c) => {
  const com = (passo, canto) => ({ ...COMPLETA, id: novoId(), capa: { passo, canto } });
  for (const [passo, canto] of [
    [MAXIMO_DE_PASSOS, [-10, -10]],
    [0, [50, 50]],
  ]) {
    await gravarTatica(c.editor, c.azul, com(passo, canto));
  }
  for (const [passo, canto] of [
    [MAXIMO_DE_PASSOS + 1, [0, 0]],
    [-1, [0, 0]],
    [0, [-10.01, 0]],
    [0, [50.01, 0]],
    [0, [0, -10.01]],
    [0, [0, 50.01]],
  ]) {
    await exigirErro(gravarTatica(c.editor, c.azul, com(passo, canto)), "tatica_capa_check");
  }
});

testar("dentro do desenho e da capa também não entra o que o app não conhece", async (c) => {
  const lixo = { sobra: "a".repeat(100) };
  const desenhos = {
    desenho: { ...DESENHO, ...lixo },
    início: comInicio(lixo),
    passo: comPasso(lixo),
    movimento: comPasso({ movimentos: { F: { ate: [1, 1], ...lixo } } }),
  };
  for (const [caso, desenho] of Object.entries(desenhos)) {
    await assert.rejects(
      gravarTatica(c.editor, c.azul, comDesenho(desenho)),
      /variante_desenho_check/,
      caso,
    );
  }
  const capa = { ...COMPLETA.capa, ...lixo };
  await exigirErro(gravarTatica(c.editor, c.azul, { ...COMPLETA, capa }), "tatica_capa_check");
});

testar(
  "nem enchimento que o JSON.parse não mostra: espaço, chave repetida, casas demais",
  async (c) => {
    const gravarTexto = (corpo) =>
      c.editor.pedir("select prancheta.gravar_tatica($1, $2::json)", [c.azul.id, corpo]);
    const corpo = JSON.stringify(COMPLETA);
    const trocar = (de, por) => {
      assert.ok(corpo.includes(de), de);
      return gravarTexto(corpo.replace(de, por));
    };
    const muito = " ".repeat(2000);
    await exigirErro(trocar('"inicio":{', `"inicio":${muito}{`), "variante_desenho_check");
    await exigirErro(
      trocar('"passos":[', `"passos":"${"a".repeat(2000)}","passos":[`),
      "variante_desenho_check",
    );
    await exigirErro(trocar("17.53", `17.53${"0".repeat(2000)}`), "variante_desenho_check");
    await exigirErro(trocar('"capa":{', `"capa":{${muito}`), "tatica_capa_check");
    await gravarTexto(corpo);
  },
);

testar("campo que o banco não conhece é recusado, e não perdido em silêncio", async (c) => {
  for (const nova of [
    { ...COMPLETA, cor: "azul" },
    { ...COMPLETA, variantes: [{ ...PRINCIPAL, cor: "azul" }] },
  ]) {
    await exigirErro(gravarTatica(c.editor, c.azul, nova), "documento_invalido");
  }
});

testar("os limites de tamanho são os do app", async (c) => {
  const campos = {
    nome: [LIMITES.nome, (nome) => ({ ...COMPLETA, nome })],
    tipo: [LIMITES.tipo, (tipo) => ({ ...COMPLETA, tipo })],
    sistema: [LIMITES.sistema, (sistema) => ({ ...COMPLETA, sistema })],
    texto: [LIMITES.orientacao, (texto) => ({ ...COMPLETA, texto })],
    id: [LIMITES.id, (id) => ({ ...COMPLETA, id })],
    origem: [LIMITES.id, (origem) => ({ ...COMPLETA, origem })],
    variante: [LIMITES.nomeDaVariante, (nome) => com({ nome })],
    "quando usar": [LIMITES.quandoUsar, (quandoUsar) => com({ quandoUsar })],
    passo: [LIMITES.textoDoPasso, (texto) => comDesenho(comPasso({ texto }))],
  };
  const com = (mudanca) => ({ ...COMPLETA, variantes: [{ ...PRINCIPAL, ...mudanca }] });
  for (const [campo, [limite, montar]] of Object.entries(campos)) {
    const cheia = montar("a".repeat(limite));
    await gravarTatica(c.editor, c.azul, { ...cheia, id: campo === "id" ? cheia.id : novoId() });
    const passou = montar("a".repeat(limite + 1));
    await assert.rejects(gravarTatica(c.editor, c.azul, passou), /check constraint/, campo);
  }
  const comVariantes = (quantas) => ({
    ...COMPLETA,
    id: novoId(),
    variantes: Array.from({ length: quantas }, (_, i) => ({ ...OUTRA, id: `variante-${i + 1}` })),
  });
  await gravarTatica(c.editor, c.azul, comVariantes(LIMITES.variantes));
  await exigirErro(
    gravarTatica(c.editor, c.azul, comVariantes(LIMITES.variantes + 1)),
    "documento_invalido",
  );
});

testar("a maior jogada que o editor permite cabe no limite, e o excesso não", async (c) => {
  const ponto = [19.123456789012345, 39.123456789012345];
  const maior = {
    versao: 1,
    inicio: { pecas: Object.fromEntries(PECAS.map((p) => [p, ponto])), bola: "F" },
    passos: Array(MAXIMO_DE_PASSOS).fill({
      texto: "ã".repeat(LIMITES.textoDoPasso),
      movimentos: Object.fromEntries(PECAS.map((p) => [p, { ate: ponto, via: ponto }])),
      bola: ponto,
    }),
  };
  await gravarTatica(c.editor, c.azul, comDesenho(maior));

  // A mesma jogada com cada número esticado até onde o ponto deixa e textos que ocupam 6 vezes mais.
  for (const passo of maior.passos) passo.texto = "\u0001".repeat(LIMITES.textoDoPasso);
  const esticada = JSON.stringify({ ...comDesenho(maior), id: novoId() }).replace(
    /(\d+\.\d+)(?=[,\]])/g,
    (numero) => numero.padEnd(45, "0"),
  );
  await exigirErro(
    c.editor.pedir("select prancheta.gravar_tatica($1, $2::json)", [c.azul.id, esticada]),
    "variante_desenho_check",
  );
});

// --- estudo ----------------------------------------------------------------

const ESTUDAR =
  "insert into prancheta.estudo (equipe_id, tatica_id, pessoa_id) values ($1, $2, $3)";

for (const ator of MEMBROS) {
  testar(`marcar e desmarcar estudo: ${ator} pode`, async (c) => {
    const tatica = await porTatica(c.azul);
    await c[ator].pedir(ESTUDAR, [c.azul.id, tatica, c[ator].id]);
    const { afetadas } = await c[ator].pedir("delete from prancheta.estudo where tatica_id = $1", [
      tatica,
    ]);
    assert.equal(afetadas, 1);
  });
}

testar("quem não é da equipe não marca estudo nela, nem descobre o que há nela", async (c) => {
  const tatica = await porTatica(c.azul);
  for (const id of [tatica, novoId()]) {
    await exigirRecusa(c.estranho.pedir(ESTUDAR, [c.azul.id, id, c.estranho.id]));
  }
  // Dizer que a tática é da própria equipe também não passa.
  await exigirErro(
    c.estranho.pedir(ESTUDAR, [c.verde.id, tatica, c.estranho.id]),
    "estudo_equipe_id_tatica_id_fkey",
  );
  await exigirRecusa(c.anonimo.pedir(ESTUDAR, [c.azul.id, tatica, c.atleta.id]));
});

testar("nem por fora das permissões alguém de fora marca estudo", async (c) => {
  await exigirErro(
    c.admin(ESTUDAR, [c.azul.id, await porTatica(c.azul), c.estranho.id]),
    "estudo_equipe_id_pessoa_id_fkey",
  );
});

testar("ninguém marca nem desmarca pelo outro, nem o dono", async (c) => {
  const tatica = await porTatica(c.azul);
  await exigirRecusa(c.dono.pedir(ESTUDAR, [c.azul.id, tatica, c.atleta.id]));
  await c.atleta.pedir(ESTUDAR, [c.azul.id, tatica, c.atleta.id]);
  await exigirRecusa(c.dono.pedir("delete from prancheta.estudo where tatica_id = $1", [tatica]));
});

testarPorAtor("ver quem estudou", TECNICOS, async (c) => {
  const tatica = await porTatica(c.azul);
  await c.colega.pedir(ESTUDAR, [c.azul.id, tatica, c.colega.id]);
  return ["select * from prancheta.estudo where tatica_id = $1", [tatica]];
});

testar("o atleta vê o próprio estudo, e só ele", async (c) => {
  const tatica = await porTatica(c.azul);
  for (const pessoa of [c.atleta, c.colega]) {
    await pessoa.pedir(ESTUDAR, [c.azul.id, tatica, pessoa.id]);
  }
  const { linhas } = await c.atleta.pedir("select pessoa_id from prancheta.estudo");
  assert.deepEqual(linhas, [{ pessoa_id: c.atleta.id }]);
});

testar("editar a tática não apaga quem já a estudou", async (c) => {
  const tatica = novaTatica();
  const revisao = await gravarTatica(c.editor, c.azul, tatica);
  await c.atleta.pedir(ESTUDAR, [c.azul.id, tatica.id, c.atleta.id]);
  await gravarTatica(c.editor, c.azul, { ...tatica, nome: "Outra" }, revisao);
  assert.equal((await c.admin("select * from prancheta.estudo")).length, 1);
});

testar("quem sai da equipe sai da lista de estudo", async (c) => {
  const tatica = await porTatica(c.azul);
  await c.atleta.pedir(ESTUDAR, [c.azul.id, tatica, c.atleta.id]);
  await c.dono.pedir("delete from prancheta.membro where pessoa_id = $1", [c.atleta.id]);
  assert.deepEqual(await c.admin("select * from prancheta.estudo"), []);
});
