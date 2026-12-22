import assert from "node:assert/strict";
import { exigirErro, exigirRecusa, prepararBanco } from "./apoio/banco.mjs";
import {
  gravarTatica,
  gravarTreino,
  lerTreinos,
  novaTatica,
  novoTreino,
  pedidoDeTreino,
  porTreino,
} from "./apoio/conteudo.mjs";
import {
  COMPLETA,
  LIMITES,
  MINUTOS,
  acharUso,
  cancelarTreino,
  colocarAtividade,
  lerTreino,
  moverItem,
  tirarItem,
  trocarMinutos,
} from "./apoio/dominio.mjs";

const { testar, testarPorAtor } = prepararBanco();
const MEMBROS = ["dono", "editor", "atleta"];
const TECNICOS = ["dono", "editor"];

const linhaDe = async (c, treino) =>
  (await c.admin("select * from prancheta.treino where id = $1", [treino.id]))[0];

/** Um treino que já está no banco, mudado por `mudar`, pronto para quem quiser gravar. */
const editando = (mudar) => async (c) => {
  const { treino } = await porTreino(c.azul);
  return pedidoDeTreino(c.azul, mudar(treino), (await linhaDe(c, treino)).revisao);
};
const noRoteiro = (mudar) => editando((treino) => ({ ...treino, roteiro: mudar(treino.roteiro) }));

// --- quem pode -------------------------------------------------------------

testarPorAtor("ver treino", MEMBROS, async (c) => {
  await porTreino(c.azul);
  return ["select * from prancheta.treino where equipe_id = $1", [c.azul.id]];
});

testarPorAtor("ler os treinos da equipe", MEMBROS, async (c) => {
  await porTreino(c.azul);
  return ["select * from prancheta.ler_treinos($1)", [c.azul.id]];
});

testarPorAtor("montar um treino", MEMBROS, async (c) => {
  const { treino } = await porTreino(c.azul);
  return [
    "select from prancheta.montar_treino($1, $2) m where m is not null",
    [c.azul.id, treino.id],
  ];
});

testarPorAtor("criar treino", TECNICOS, (c) => pedidoDeTreino(c.azul, novoTreino()));

testarPorAtor(
  "editar treino",
  TECNICOS,
  editando((treino) => ({ ...treino, local: "Quadra 2" })),
);

testarPorAtor("cancelar treino, com roteiro e tudo", TECNICOS, editando(cancelarTreino));

testarPorAtor("ver roteiro", MEMBROS, async (c) => {
  await porTreino(c.azul);
  return ["select * from prancheta.item_treino where equipe_id = $1", [c.azul.id]];
});

testarPorAtor(
  "pôr atividade no roteiro",
  TECNICOS,
  noRoteiro((roteiro) => colocarAtividade(roteiro, { nome: "Aquecimento", minutos: 10 })),
);

testarPorAtor(
  "mudar ordem e minutos do roteiro",
  TECNICOS,
  noRoteiro((roteiro) => trocarMinutos(moverItem(roteiro, "item-2", 0), "item-1", 20)),
);

testarPorAtor(
  "tirar item do roteiro",
  TECNICOS,
  noRoteiro((roteiro) => tirarItem(roteiro, "item-1")),
);

testar("treino e roteiro não se gravam por fora da função, e treino ninguém apaga", async (c) => {
  await porTreino(c.azul);
  for (const sql of [
    `insert into prancheta.treino (equipe_id, id, foco, dia, comeca, termina, local, cancelado)
       values ($1, 'novo', 'X', '2027-01-10', '20:00', '21:00', 'X', false)`,
    "update prancheta.treino set cancelado = true where equipe_id = $1",
    "delete from prancheta.treino where equipe_id = $1",
    `insert into prancheta.item_treino (equipe_id, treino_id, id, ordem, minutos, atividade)
       select equipe_id, id, 'item-9', 9, 10, 'Invasão' from prancheta.treino where equipe_id = $1`,
    "update prancheta.item_treino set minutos = 20 where equipe_id = $1",
    "delete from prancheta.item_treino where equipe_id = $1",
  ]) {
    await exigirRecusa(c.dono.pedir(sql, [c.azul.id]));
  }
});

// --- o que cabe no roteiro -------------------------------------------------

const comItem = (item) => ({ ...novoTreino(), roteiro: [{ id: "item-1", minutos: 15, ...item }] });
const DE_TATICA = {
  tipo: "tatica",
  tatica: { id: COMPLETA.id, nome: COMPLETA.nome },
  variante: { id: "variante-1", nome: "Principal" },
};

testar("o item é tática ou atividade: nunca os dois, nunca nenhum", async (c) => {
  const gravar = (item) => gravarTreino(c.editor, c.azul, comItem(item));
  await gravar(DE_TATICA);
  await gravar({ tipo: "atividade", nome: "Rachão" });
  await exigirErro(gravar({ ...DE_TATICA, nome: "Rachão" }), "tatica_ou_atividade");
  await exigirErro(gravar({ tipo: "atividade" }), "tatica_ou_atividade");
  await exigirErro(gravar({ tipo: "atividade", nome: "   " }), "item_treino_atividade_check");
});

testar("a tática do roteiro é sempre a da equipe do treino", async (c) => {
  // Editor das duas: a permissão não o impede de citar o id de fora.
  await c.admin(
    "insert into prancheta.membro (equipe_id, pessoa_id, papel) values ($1, $2, 'editor')",
    [c.verde.id, c.editor.id],
  );
  const deFora = novaTatica({ nome: "Segredo da verde" });
  const revisao = await gravarTatica(c.editor, c.verde, deFora);
  const treino = comItem({ ...DE_TATICA, tatica: { id: deFora.id, nome: "Chute" } });
  await gravarTreino(c.editor, c.azul, treino);

  // Citar não mostra nada da outra equipe, nem prende a tática dela.
  const lido = JSON.stringify(await lerTreinos(c.atleta, c.azul));
  assert.ok(!lido.includes("Segredo"));
  const { linhas } = await c.atleta.pedir("select * from prancheta.tatica where id = $1", [
    deFora.id,
  ]);
  assert.deepEqual(linhas, []);
  await c.editor.pedir("select prancheta.apagar_tatica($1, $2, $3)", [
    c.verde.id,
    deFora.id,
    revisao,
  ]);
});

testar("ninguém põe item no treino de outra equipe", async (c) => {
  const { treino } = await porTreino(c.azul);
  const { revisao } = await linhaDe(c, treino);
  const invadido = { ...treino, roteiro: [] };
  await exigirErro(gravarTreino(c.estranho, c.azul, invadido, revisao), "sem_permissao");
  await exigirErro(gravarTreino(c.estranho, c.verde, invadido, revisao), "mudou_no_servidor");
  assert.deepEqual((await lerTreinos(c.atleta, c.azul))[0].treino, treino);
});

testar("o mesmo treino cabe em duas equipes, e mudar um não mexe no outro", async (c) => {
  const treino = novoTreino();
  const revisao = await gravarTreino(c.verde.editor, c.verde, treino);
  await gravarTreino(c.editor, c.azul, treino);
  assert.deepEqual((await lerTreinos(c.verde.atleta, c.verde))[0].treino, treino);
  const semRoteiro = { ...treino, roteiro: [] };
  await gravarTreino(c.verde.editor, c.verde, semRoteiro, revisao);
  assert.deepEqual((await lerTreinos(c.atleta, c.azul))[0].treino, treino);
  assert.deepEqual((await lerTreinos(c.verde.atleta, c.verde))[0].treino, semRoteiro);
});

// --- ninguém sobrescreve o outro -------------------------------------------

testar("quem edita um treino antigo é avisado, e reenviar o mesmo é sucesso", async (c) => {
  const treino = novoTreino();
  const primeira = await gravarTreino(c.editor, c.azul, treino);
  assert.equal(await gravarTreino(c.editor, c.azul, treino), primeira);

  const cancelado = cancelarTreino(treino);
  const segunda = await gravarTreino(c.dono, c.azul, cancelado, primeira);
  assert.equal(await gravarTreino(c.dono, c.azul, cancelado, primeira), segunda);
  const { mudado_por } = await linhaDe(c, treino);
  assert.equal(mudado_por, c.dono.id);

  const semAtividade = { ...treino, roteiro: tirarItem(treino.roteiro, "item-2") };
  for (const revisao of [primeira, null]) {
    await exigirErro(gravarTreino(c.editor, c.azul, semAtividade, revisao), "mudou_no_servidor");
  }
  assert.deepEqual((await lerTreinos(c.atleta, c.azul))[0].treino, cancelado);
});

testar("editar treino que não existe não o cria", async (c) => {
  await exigirErro(
    gravarTreino(c.editor, c.azul, novoTreino(), "00000000-0000-4000-8000-000000000000"),
    "mudou_no_servidor",
  );
});

testar("mandar o mesmo treino com as chaves em outra ordem não muda nada", async (c) => {
  const treino = novoTreino();
  const revisao = await gravarTreino(c.editor, c.azul, treino);
  const virar = (valor) =>
    valor === null || typeof valor !== "object" || Array.isArray(valor)
      ? valor
      : Object.fromEntries(Object.entries(valor).reverse());
  const virado = virar({ ...treino, roteiro: treino.roteiro.map(virar) });
  assert.equal(await gravarTreino(c.editor, c.azul, virado, revisao), revisao);
  const trocado = { ...treino, roteiro: [...treino.roteiro].reverse() };
  assert.notEqual(await gravarTreino(c.editor, c.azul, trocado, revisao), revisao);
});

testar("uma equipe tem no máximo 2000 treinos, e editar no limite ainda passa", async (c) => {
  const treino = novoTreino();
  const revisao = await gravarTreino(c.editor, c.azul, treino);
  await c.admin(
    `insert into prancheta.treino (equipe_id, id, foco, dia, comeca, termina, local, cancelado)
     select $1, 'a' || i, 'X', '2020-01-01', '20:00', '21:00', 'X', true
     from generate_series(1, 1998) i`,
    [c.azul.id],
  );
  await gravarTreino(c.editor, c.azul, novoTreino());
  await exigirErro(gravarTreino(c.editor, c.azul, novoTreino()), "limite_atingido");
  await gravarTreino(c.verde.editor, c.verde, novoTreino());
  await gravarTreino(c.editor, c.azul, cancelarTreino(treino), revisao);
});

// --- o que o app não saberia ler -------------------------------------------

testar("o banco recusa todo treino que o app não saberia ler", async (c) => {
  const bom = novoTreino();
  const [item] = bom.roteiro;
  const ruins = {
    "versão desconhecida": { ...bom, versao: 2 },
    "sem versão": { ...bom, versao: undefined },
    "sem foco": { ...bom, foco: undefined },
    "foco em branco": { ...bom, foco: "\u00a0" },
    "sem local": { ...bom, local: "" },
    "dia que não existe": { ...bom, dia: "2027-02-29" },
    "dia sem zero": { ...bom, dia: "2027-1-9" },
    "dia por extenso": { ...bom, dia: "today" },
    "dia sem fim": { ...bom, dia: "infinity" },
    "hora que não existe": { ...bom, comeca: "24:00" },
    "fim às 24:00": { ...bom, termina: "24:00" },
    "hora com segundos": { ...bom, comeca: "20:00:00" },
    "hora com fuso": { ...bom, comeca: "20:00-03" },
    "fim igual ao começo": { ...bom, termina: bom.comeca },
    "objetivo nulo": { ...bom, objetivo: null },
    "cancelado falso": { ...bom, cancelado: false },
    "sem roteiro": { ...bom, roteiro: undefined },
    "roteiro fora de lista": { ...bom, roteiro: {} },
    "minutos em texto": { ...bom, roteiro: [{ ...item, minutos: "15" }] },
    "zero minutos": { ...bom, roteiro: [{ ...item, minutos: 0 }] },
    "meio minuto": { ...bom, roteiro: [{ ...item, minutos: 0.5 }] },
    "tipo trocado": { ...bom, roteiro: [{ ...item, tipo: "atividade" }] },
    "tática sem variante": { ...bom, roteiro: [{ ...item, variante: undefined }] },
    "tática sem nome": { ...bom, roteiro: [{ ...item, tatica: { id: "a" } }] },
    "item sem id": { ...bom, roteiro: [{ ...item, id: undefined }] },
    "dois itens com o mesmo id": { ...bom, roteiro: [item, item] },
  };
  for (const [caso, treino] of Object.entries(ruins)) {
    assert.throws(() => lerTreino(JSON.parse(JSON.stringify(treino))), undefined, caso);
    await assert.rejects(gravarTreino(c.editor, c.azul, treino), undefined, caso);
  }
  await exigirErro(gravarTreino(c.editor, c.azul, { ...bom, presenca: [] }), "documento_invalido");
  assert.deepEqual(await lerTreinos(c.editor, c.azul), []);
});

// Os tamanhos de foco, local, objetivo e atividade são os dos campos em src/features/calendario.
testar("os limites de tamanho são os do app", async (c) => {
  const comNome = (nome) => comItem({ ...DE_TATICA, tatica: { id: "a", nome } });
  const comVariante = (nome) => comItem({ ...DE_TATICA, variante: { id: "a", nome } });
  const campos = {
    foco: [60, (foco) => ({ ...novoTreino(), foco })],
    local: [60, (local) => ({ ...novoTreino(), local })],
    objetivo: [140, (objetivo) => ({ ...novoTreino(), objetivo })],
    atividade: [60, (nome) => comItem({ tipo: "atividade", nome })],
    tática: [LIMITES.nome, comNome],
    variante: [LIMITES.nomeDaVariante, comVariante],
  };
  for (const [campo, [limite, montar]] of Object.entries(campos)) {
    await gravarTreino(c.editor, c.azul, montar("a".repeat(limite)));
    const passou = montar("a".repeat(limite + 1));
    await assert.rejects(gravarTreino(c.editor, c.azul, passou), /check constraint/, campo);
  }
  await gravarTreino(c.editor, c.azul, comItem({ ...DE_TATICA, minutos: MINUTOS.maximo }));
  await exigirErro(
    gravarTreino(c.editor, c.azul, comItem({ ...DE_TATICA, minutos: MINUTOS.maximo + 1 })),
    "item_treino_minutos_check",
  );
  const comItens = (quantos) => ({
    ...novoTreino(),
    roteiro: Array.from({ length: quantos }, (_, i) => ({
      ...DE_TATICA,
      id: `item-${i + 1}`,
      minutos: 5,
    })),
  });
  await gravarTreino(c.editor, c.azul, comItens(100));
  await exigirErro(gravarTreino(c.editor, c.azul, comItens(101)), "documento_invalido");
});

// --- tática usada em treino ------------------------------------------------

testar("tática arquivada continua no treino", async (c) => {
  const { tatica } = await porTreino(c.azul);
  await c.editor.pedir("update prancheta.tatica set arquivada_em = now() where id = $1", [
    tatica.id,
  ]);
  const { linhas } = await c.atleta.pedir(
    `select t.nome from prancheta.item_treino i
     join prancheta.tatica t on t.equipe_id = i.equipe_id and t.id = i.tatica_id`,
  );
  assert.deepEqual(linhas, [{ nome: "Quebra" }]);
});

testar("nem por fora das permissões se apaga tática usada em treino", async (c) => {
  const { tatica } = await porTreino(c.azul);
  await exigirErro(
    c.admin("delete from prancheta.tatica where id = $1", [tatica.id]),
    "tatica_usada_em_treino",
  );
});

testar("a tática que sai do roteiro volta a poder ser apagada", async (c) => {
  const { tatica, treino } = await porTreino(c.azul);
  assert.equal(acharUso(tatica.id, { lidos: [treino], semAbrir: 0 }), "em treino");
  const semEla = { ...treino, roteiro: tirarItem(treino.roteiro, "item-1") };
  await gravarTreino(c.editor, c.azul, semEla, (await linhaDe(c, treino)).revisao);
  assert.equal(acharUso(tatica.id, { lidos: [semEla], semAbrir: 0 }), "nenhum");
  const [{ revisao }] = await c.admin("select revisao from prancheta.tatica");
  await c.editor.pedir("select prancheta.apagar_tatica($1, $2, $3)", [
    c.azul.id,
    tatica.id,
    revisao,
  ]);
});

testar("treino que chega antes da tática já a segura quando ela chega", async (c) => {
  const tatica = novaTatica();
  await gravarTreino(c.editor, c.azul, novoTreino(tatica));
  const revisao = await gravarTatica(c.editor, c.azul, tatica);
  await exigirErro(
    c.editor.pedir("select prancheta.apagar_tatica($1, $2, $3)", [c.azul.id, tatica.id, revisao]),
    "tatica_usada_em_treino",
  );
});

testar("excluir a equipe leva tudo dela, e nada da outra", async (c) => {
  await porTreino(c.azul);
  await porTreino(c.verde);
  await c.dono.pedir("delete from prancheta.equipe where id = $1", [c.azul.id]);
  for (const tabela of ["membro", "tatica", "variante", "treino", "item_treino"]) {
    const equipes = await c.admin(`select distinct equipe_id from prancheta.${tabela}`);
    assert.deepEqual(equipes, [{ equipe_id: c.verde.id }], tabela);
  }
});

testar("quem excluiu a conta some do treino que mudou, e o treino fica", async (c) => {
  const treino = novoTreino();
  await gravarTreino(c.editor, c.azul, treino);
  await c.editor.pedir("select prancheta.excluir_conta()");
  assert.equal((await linhaDe(c, treino)).mudado_por, null);
});
