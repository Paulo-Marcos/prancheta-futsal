import assert from "node:assert/strict";
import { exigirErro, exigirRecusa, prepararBanco } from "./apoio/banco.mjs";
import { criarTatica } from "./apoio/taticas.mjs";

const { testar, testarPorAtor } = prepararBanco();
const MEMBROS = ["dono", "editor", "atleta"];
const TECNICOS = ["dono", "editor"];

const CRIAR_TREINO = `insert into prancheta.treino (equipe_id, inicio, duracao_minutos, local, objetivo)
  values ($1, '2027-01-10T20:00:00-03:00', 90, 'Ginásio', 'Saída de pressão') returning id`;

async function criarTreino(equipe) {
  return (await equipe.editor.pedir(CRIAR_TREINO, [equipe.id])).linhas[0].id;
}

const CRIAR_ITEM = `insert into prancheta.item_treino
  (treino_id, equipe_id, ordem, minutos, tatica_id, atividade) values ($1, $2, 0, 15, $3, $4)`;

async function criarTreinoComTatica(equipe) {
  const treino = await criarTreino(equipe);
  const tatica = await criarTatica(equipe);
  await equipe.editor.pedir(CRIAR_ITEM, [treino, equipe.id, tatica, null]);
  return { treino, tatica };
}

// --- quem pode -------------------------------------------------------------

testarPorAtor("ver treino", MEMBROS, async (c) => {
  await criarTreino(c.azul);
  return ["select * from prancheta.treino where equipe_id = $1", [c.azul.id]];
});

testarPorAtor("criar treino", TECNICOS, (c) => [CRIAR_TREINO, [c.azul.id]]);

testarPorAtor("editar treino", TECNICOS, async (c) => [
  "update prancheta.treino set local = 'Quadra 2' where id = $1",
  [await criarTreino(c.azul)],
]);

testarPorAtor("cancelar treino, com roteiro e tudo", TECNICOS, async (c) => [
  "delete from prancheta.treino where id = $1",
  [(await criarTreinoComTatica(c.azul)).treino],
]);

testarPorAtor("ver roteiro", MEMBROS, async (c) => [
  "select * from prancheta.item_treino where treino_id = $1",
  [(await criarTreinoComTatica(c.azul)).treino],
]);

testarPorAtor("pôr atividade no roteiro", TECNICOS, async (c) => [
  CRIAR_ITEM,
  [await criarTreino(c.azul), c.azul.id, null, "Aquecimento"],
]);

testarPorAtor("mudar ordem e minutos do roteiro", TECNICOS, async (c) => [
  "update prancheta.item_treino set ordem = 3, minutos = 20 where treino_id = $1",
  [(await criarTreinoComTatica(c.azul)).treino],
]);

testarPorAtor("tirar item do roteiro", TECNICOS, async (c) => [
  "delete from prancheta.item_treino where treino_id = $1",
  [(await criarTreinoComTatica(c.azul)).treino],
]);

// --- o que cabe no roteiro -------------------------------------------------

testar("o item é tática ou atividade: nunca os dois, nunca nenhum", async (c) => {
  const treino = await criarTreino(c.azul);
  const tatica = await criarTatica(c.azul);
  const inserir = (t, atividade) => c.editor.pedir(CRIAR_ITEM, [treino, c.azul.id, t, atividade]);

  assert.equal((await inserir(tatica, null)).afetadas, 1);
  assert.equal((await inserir(null, "Rachão")).afetadas, 1);
  await exigirErro(inserir(tatica, "Rachão"), "tatica_ou_atividade");
  await exigirErro(inserir(null, null), "tatica_ou_atividade");
  await exigirErro(inserir(null, "   "), "item_treino_atividade_check");
});

testar("a tática do roteiro é da mesma equipe do treino", async (c) => {
  // Editor das duas: a permissão não o impede, então quem segura é a chave.
  await c.admin(
    "insert into prancheta.membro (equipe_id, pessoa_id, papel) values ($1, $2, 'editor')",
    [c.verde.id, c.editor.id],
  );
  const treino = await criarTreino(c.azul);
  const minha = await criarTatica(c.azul);
  const deFora = await criarTatica(c.verde);

  await exigirErro(
    c.editor.pedir(CRIAR_ITEM, [treino, c.azul.id, deFora, null]),
    "tatica_usada_em_treino",
  );
  // Nem mentindo a equipe do item, nem trocando a tática depois.
  await exigirErro(
    c.editor.pedir(CRIAR_ITEM, [treino, c.verde.id, deFora, null]),
    "item_treino_treino_id_equipe_id_fkey",
  );
  await c.editor.pedir(CRIAR_ITEM, [treino, c.azul.id, minha, null]);
  await exigirErro(
    c.editor.pedir("update prancheta.item_treino set tatica_id = $1", [deFora]),
    "tatica_usada_em_treino",
  );
});

testar("ninguém põe item no treino de outra equipe", async (c) => {
  const treino = await criarTreino(c.azul);
  await exigirRecusa(c.estranho.pedir(CRIAR_ITEM, [treino, c.azul.id, null, "Invasão"]));
  await exigirErro(
    c.estranho.pedir(CRIAR_ITEM, [treino, c.verde.id, null, "Invasão"]),
    "item_treino_treino_id_equipe_id_fkey",
  );
});

// --- tática usada em treino ------------------------------------------------

testar("tática arquivada continua no treino", async (c) => {
  const { treino, tatica } = await criarTreinoComTatica(c.azul);
  await c.editor.pedir("update prancheta.tatica set arquivada_em = now() where id = $1", [tatica]);
  const { linhas } = await c.atleta.pedir(
    `select t.nome from prancheta.item_treino i join prancheta.tatica t on t.id = i.tatica_id
     where i.treino_id = $1`,
    [treino],
  );
  assert.deepEqual(linhas, [{ nome: "Quebra" }]);
});

testar("nem por fora das permissões se apaga tática usada em treino", async (c) => {
  const { tatica } = await criarTreinoComTatica(c.azul);
  await exigirErro(
    c.admin("delete from prancheta.tatica where id = $1", [tatica]),
    "tatica_usada_em_treino",
  );
});

testar("excluir a equipe leva tudo dela, e nada da outra", async (c) => {
  await criarTreinoComTatica(c.azul);
  await criarTreinoComTatica(c.verde);
  await c.dono.pedir("delete from prancheta.equipe where id = $1", [c.azul.id]);
  for (const tabela of ["membro", "tatica", "treino", "item_treino"]) {
    const equipes = await c.admin(`select distinct equipe_id from prancheta.${tabela}`);
    assert.deepEqual(equipes, [{ equipe_id: c.verde.id }], tabela);
  }
});
