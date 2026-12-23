// Táticas e treinos da equipe, do aparelho de uma pessoa ao de outra, com as permissões de verdade. O
// que mais importa aqui: nada do que alguém desenhou se perde.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { criarApi } from "./apoio/api.mjs";
import { LIMITES, LIMITES_DO_TREINO } from "./apoio/doApp.mjs";
import { montarAparelho, recusar, valorDe } from "./apoio/cena.mjs";
import { montarTatica, montarTreino } from "./apoio/exemplos.mjs";

let api;
let rodada = 0;
let cena;

before(async () => {
  api = await criarApi();
});
after(() => api.fechar());

async function chegar(nome) {
  const pessoa = await api.cadastrar(nome, `p${rodada}-${nome}@exemplo.test`);
  const app = await montarAparelho(api, pessoa);
  return { ...pessoa, app };
}
async function chamar(tecnico, equipe, pessoa, papel) {
  const { codigo } = valorDe(await tecnico.app.servidor.equipes.convidar(equipe, papel, 7));
  valorDe(await pessoa.app.servidor.equipes.aceitarConvite(codigo));
  await pessoa.app.entrar(pessoa);
}

beforeEach(async () => {
  rodada++;
  const [tecnico, editor, atleta] = [
    await chegar("Dani"),
    await chegar("Edi"),
    await chegar("Ale"),
  ];
  const equipe = valorDe(await tecnico.app.servidor.equipes.criar("Azul"));
  await tecnico.app.entrar(tecnico);
  await chamar(tecnico, equipe, editor, "editor");
  await chamar(tecnico, equipe, atleta, "atleta");
  cena = { equipe, tecnico, editor, atleta };
});

const emNomeDe = ({ id }) => ({ equipeId: cena.equipe, pessoaId: id });
const daEquipe = (pessoa) => pessoa.app.porLugar.taticasDoLugar(emNomeDe(pessoa));
const treinosDaEquipe = (pessoa) => pessoa.app.porLugar.treinosDoLugar(emNomeDe(pessoa));
const nomesDe = ({ taticas }) => taticas.map(({ nome }) => nome);
const noBanco = async (id) =>
  (
    await api.admin("select nome from prancheta.tatica where equipe_id = $1 and id = $2", [
      cena.equipe,
      id,
    ])
  )[0]?.nome;
const rascunhosDe = (pessoa) => pessoa.app.rascunhos.listarRascunhos(emNomeDe(pessoa));
const alvo = (pessoa, id, tipo = "tatica") => ({ ...emNomeDe(pessoa), tipo, id });
/** A tática que todos já viram, e a revisão dela em cada aparelho. */
async function comUma(id = "a1") {
  await daEquipe(cena.tecnico).guardar(montarTatica(id), null);
  const vistas = {};
  for (const quem of ["tecnico", "editor", "atleta"]) {
    vistas[quem] = (await cena[quem].app.verTaticas()).lugar.revisoes.get(id);
  }
  return vistas;
}

test("o que o técnico cria, o atleta vê igual, e o rascunho não sobra", async () => {
  const { tecnico, atleta } = cena;
  await daEquipe(tecnico).guardar(montarTatica("a1", { nome: "Saída 3-1" }), null);
  await treinosDaEquipe(tecnico).guardar(montarTreino("t1", [montarTatica("a1")]), null);
  assert.deepEqual(await rascunhosDe(tecnico), []);
  const lido = await atleta.app.verTaticas();
  assert.deepEqual(lido.taticas, [montarTatica("a1", { nome: "Saída 3-1" })]);
  assert.equal(lido.lugar.equipe.meuPapel, "atleta");
  const { bons } = await atleta.app.verTreinos();
  assert.deepEqual(bons, [montarTreino("t1", [montarTatica("a1")])]);
});

test("atleta não grava, não arquiva e não apaga, e o banco fica como estava", async () => {
  const { atleta } = cena;
  const { atleta: revisao } = await comUma();
  const mudada = montarTatica("a1", { nome: "Do atleta" });
  await recusar(daEquipe(atleta).guardar(mudada, revisao), "sem_permissao");
  await recusar(daEquipe(atleta).marcar("arquivo", "a1", true), "nada_mudou");
  await recusar(daEquipe(atleta).apagar("a1"), "sem_permissao");
  assert.equal(await noBanco("a1"), "Tática a1");
});

test("duas pessoas mudam a mesma: a segunda sabe quem foi, e as duas versões existem", async () => {
  const { tecnico, editor } = cena;
  const revisoes = await comUma();
  await daEquipe(editor).guardar(montarTatica("a1", { nome: "Do Edi" }), revisoes.editor);
  const minha = montarTatica("a1", { nome: "Da Dani" });
  const recusa = await recusar(
    daEquipe(tecnico).guardar(minha, revisoes.tecnico),
    "mudou_no_servidor",
  );
  assert.equal(recusa.quem, "Edi");
  assert.equal(recusa.foiEla, false);
  assert.ok(recusa.quando);
  assert.equal(await noBanco("a1"), "Do Edi");
  assert.equal((await rascunhosDe(tecnico))[0].registro.nome, "Da Dani");

  const copia = await tecnico.app.gravacao.virarCopia(alvo(tecnico, "a1"));
  assert.notEqual(copia.id, "a1");
  // O app fechou aqui: a cópia já está guardada e continua à espera.
  assert.equal((await rascunhosDe(tecnico)).length, 1);
  await tecnico.app.gravacao.enviarRascunho(copia);
  assert.deepEqual(await rascunhosDe(tecnico), []);
  const nomes = nomesDe(await editor.app.verTaticas()).sort();
  assert.deepEqual(nomes, ["Da Dani (cópia)", "Do Edi"]);
});

test("trocar pela minha vale por cima da que está lá agora, mesmo que ela mude de novo", async () => {
  const { tecnico, editor } = cena;
  await treinosDaEquipe(tecnico).guardar(montarTreino("t1"), null);
  const partida = (await editor.app.verTreinos()).lugar.revisoes.get("t1");
  await tecnico.app.verTreinos();
  await treinosDaEquipe(editor).guardar(montarTreino("t1", [], { foco: "Do Edi" }), partida);
  await recusar(
    treinosDaEquipe(tecnico).guardar(montarTreino("t1", [], { foco: "Da Dani" }), partida),
    "mudou_no_servidor",
  );
  const segunda = (await editor.app.verTreinos()).lugar.revisoes.get("t1");
  await treinosDaEquipe(editor).guardar(montarTreino("t1", [], { foco: "Do Edi 2" }), segunda);
  await tecnico.app.gravacao.trocarPelaMinha(alvo(tecnico, "t1", "treino"));
  assert.equal((await editor.app.verTreinos()).bons[0].foco, "Da Dani");
  assert.deepEqual(await rascunhosDe(tecnico), []);
});

test("a resposta que não voltou: enviar de novo não duplica nem acusa ninguém", async () => {
  const { tecnico, editor } = cena;
  tecnico.app.mudarRede("sem resposta");
  await recusar(daEquipe(tecnico).guardar(montarTatica("a1"), null), "sem_internet");
  assert.equal(await noBanco("a1"), "Tática a1");
  assert.equal((await rascunhosDe(tecnico)).length, 1);
  tecnico.app.mudarRede("boa");
  await tecnico.app.gravacao.enviarRascunho(alvo(tecnico, "a1"));
  assert.deepEqual(await rascunhosDe(tecnico), []);
  assert.equal((await editor.app.verTaticas()).taticas.length, 1);
});

test("a resposta não voltou e a pessoa continuou editando: o conflito é com ela mesma", async () => {
  const { tecnico } = cena;
  const { tecnico: partida } = await comUma();
  tecnico.app.mudarRede("sem resposta");
  const primeira = montarTatica("a1", { nome: "Primeira" });
  await recusar(daEquipe(tecnico).guardar(primeira, partida), "sem_internet");
  tecnico.app.mudarRede("boa");
  const segunda = montarTatica("a1", { nome: "Segunda" });
  const recusa = await recusar(daEquipe(tecnico).guardar(segunda, partida), "mudou_no_servidor");
  assert.equal(recusa.foiEla, true);
  await tecnico.app.gravacao.trocarPelaMinha(alvo(tecnico, "a1"));
  assert.equal(await noBanco("a1"), "Segunda");
});

test("sem internet a mudança espera no aparelho, e a lista continua como a equipe a vê", async () => {
  const { tecnico } = cena;
  const { tecnico: partida } = await comUma();
  tecnico.app.mudarRede("fora");
  const mudada = montarTatica("a1", { nome: "No ônibus" });
  await recusar(daEquipe(tecnico).guardar(mudada, partida), "sem_internet");
  const lido = await tecnico.app.verTaticas();
  assert.deepEqual(nomesDe(lido), ["Tática a1"]);
  assert.equal(lido.lugar.falha, "sem_internet");
  assert.deepEqual(
    lido.lugar.rascunhos.map(({ registro, pronto, revisao }) => [registro.nome, pronto, revisao]),
    [["No ônibus", true, partida]],
  );
});

test("quem deixou de ser editor no meio guarda o que fez só no celular", async () => {
  const { tecnico, editor } = cena;
  const { editor: partida } = await comUma();
  valorDe(await tecnico.app.servidor.equipes.mudarPapel(cena.equipe, editor.id, "atleta"));
  const mudada = montarTatica("a1", { nome: "Do Edi" });
  await recusar(daEquipe(editor).guardar(mudada, partida), "sem_permissao");
  assert.equal(await editor.app.gravacao.passarParaOCelular(alvo(editor, "a1")), true);
  assert.deepEqual(await rascunhosDe(editor), []);
  assert.deepEqual((await editor.app.taticas.taticasNoAparelho.ler()).taticas, [mudada]);
  assert.equal(await noBanco("a1"), "Tática a1");
});

test("alguém apagou enquanto a pessoa editava: ela sabe, e o que fez não volta sozinho", async () => {
  const { tecnico, editor } = cena;
  const { editor: partida } = await comUma();
  assert.equal(await daEquipe(tecnico).apagar("a1"), "apagou");
  await recusar(
    daEquipe(editor).guardar(montarTatica("a1", { nome: "Do Edi" }), partida),
    "apagada",
  );
  assert.equal((await rascunhosDe(editor)).length, 1);
  assert.equal(await noBanco("a1"), undefined);
});

test("apagar a que está num treino não apaga, nem quando o aparelho ainda não sabe do treino", async () => {
  const { tecnico, editor } = cena;
  await comUma();
  await treinosDaEquipe(tecnico).guardar(montarTreino("t1", [montarTatica("a1")]), null);
  assert.equal(await daEquipe(editor).apagar("a1"), "em treino");
  assert.equal(await noBanco("a1"), "Tática a1");
});

test("apagar a que alguém acabou de mudar pede de novo, em vez de apagar o que ela não viu", async () => {
  const { tecnico, editor } = cena;
  const { editor: partida } = await comUma();
  await daEquipe(editor).guardar(montarTatica("a1", { nome: "Do Edi" }), partida);
  await recusar(daEquipe(tecnico).apagar("a1"), "mudou_no_servidor");
  assert.equal(await noBanco("a1"), "Do Edi");
});

test("cancelar o treino fica em cima do que o outro mudou, sem desfazer", async () => {
  const { tecnico, editor } = cena;
  await treinosDaEquipe(tecnico).guardar(montarTreino("t1"), null);
  const lido = (await editor.app.verTreinos()).bons[0];
  await tecnico.app.verTreinos();
  const partida = (await tecnico.app.verTreinos()).lugar.revisoes.get("t1");
  await treinosDaEquipe(tecnico).guardar(montarTreino("t1", [], { local: "Quadra 2" }), partida);
  await treinosDaEquipe(editor).mudar(lido, (treino) => ({ ...treino, cancelado: true }));
  const [final] = (await tecnico.app.verTreinos()).bons;
  assert.deepEqual([final.local, final.cancelado], ["Quadra 2", true]);
});

test("estudo sem internet vale para a pessoa na hora, sobe depois, e só quem edita vê a turma", async () => {
  const { tecnico, editor, atleta } = cena;
  await comUma();
  atleta.app.mudarRede("fora");
  await daEquipe(atleta).marcar("estudo", "a1", true);
  assert.ok((await atleta.app.verTaticas()).marcas.estudadas.has("a1"));
  assert.equal((await tecnico.app.verTaticas()).lugar.estudos.get("a1"), undefined);
  atleta.app.mudarRede("boa");
  assert.ok((await atleta.app.verTaticas()).marcas.estudadas.has("a1"));
  assert.ok(!atleta.app.memoria.chaves().some((chave) => chave.includes("equipe:estudo:")));

  await daEquipe(editor).marcar("estudo", "a1", true);
  await editor.app.verTaticas();
  const quem = (await tecnico.app.verTaticas()).lugar.estudos.get("a1");
  assert.deepEqual([...quem].sort(), [atleta.id, editor.id].sort());
  const doAtleta = (await atleta.app.verTaticas()).lugar.estudos.get("a1");
  assert.deepEqual([...doAtleta], [atleta.id]);

  await daEquipe(atleta).marcar("estudo", "a1", false);
  assert.ok(!(await atleta.app.verTaticas()).marcas.estudadas.has("a1"));
  assert.deepEqual([...(await tecnico.app.verTaticas()).lugar.estudos.get("a1")], [editor.id]);
});

test("estudo repetido e o de uma tática apagada não ficam pendentes para sempre", async () => {
  const { tecnico, atleta } = cena;
  await comUma();
  atleta.app.mudarRede("sem resposta");
  await daEquipe(atleta).marcar("estudo", "a1", true);
  await atleta.app.verTaticas();
  atleta.app.mudarRede("boa");
  await atleta.app.verTaticas();
  await daEquipe(tecnico).guardar(montarTatica("a2"), null);
  await atleta.app.verTaticas();
  await daEquipe(atleta).marcar("estudo", "a2", true);
  await daEquipe(tecnico).apagar("a2");
  const lido = await atleta.app.verTaticas();
  assert.deepEqual(nomesDe(lido), ["Tática a1"]);
  assert.equal(lido.lugar.falha, null);
  assert.ok(!atleta.app.memoria.chaves().some((chave) => chave.includes("equipe:estudo:")));
});

test("a que não abre neste app não some com as outras, e nunca é regravada", async () => {
  const { tecnico, atleta } = cena;
  await comUma();
  await api.guardarTrabalho(cena.equipe, 1, 0);
  const antes = await api.admin("select revisao from prancheta.tatica where id = 'tatica-1'");
  const lido = await tecnico.app.verTaticas();
  assert.deepEqual(nomesDe(lido), ["Tática a1"]);
  assert.deepEqual(lido.danificadas, ["tatica-1"]);
  await atleta.app.verTaticas();
  const depois = await api.admin("select revisao from prancheta.tatica where id = 'tatica-1'");
  assert.deepEqual(depois, antes);
});

test("mais de mil treinos vêm todos", async () => {
  await api.guardarTrabalho(cena.equipe, 0, 1203);
  assert.equal((await cena.atleta.app.verTreinos()).bons.length, 1203);
});

test("a tática 501 é recusada com a frase do limite, e o rascunho fica", async () => {
  await api.guardarTrabalho(cena.equipe, 500, 0);
  await recusar(daEquipe(cena.tecnico).guardar(montarTatica("a1"), null), "limite_atingido");
  assert.equal((await rascunhosDe(cena.tecnico)).length, 1);
});

test("o banco aceita tudo no limite do app, e recusa um a mais", async () => {
  const { tecnico } = cena;
  const cheio = (quantos) => "é".repeat(quantos);
  const [variante] = montarTatica("a1").variantes;
  const passo = { ...variante.desenho.passos[0], texto: cheio(LIMITES.textoDoPasso) };
  const variantes = Array.from({ length: LIMITES.variantes }, (_, i) => ({
    id: `variante-${i}`,
    nome: cheio(LIMITES.nomeDaVariante),
    quandoUsar: cheio(LIMITES.quandoUsar),
    desenho: { ...variante.desenho, passos: [passo] },
  }));
  const tatica = montarTatica("a".repeat(LIMITES.id), {
    nome: cheio(LIMITES.nome),
    tipo: cheio(LIMITES.tipo),
    sistema: cheio(LIMITES.sistema),
    texto: cheio(LIMITES.orientacao),
    variantes,
  });
  await daEquipe(tecnico).guardar(tatica, null);
  const roteiro = Array.from({ length: LIMITES_DO_TREINO.itens }, (_, i) => ({
    id: `item-${i}`,
    tipo: "atividade",
    minutos: 5,
    nome: cheio(LIMITES_DO_TREINO.atividade),
  }));
  const treino = montarTreino("t1", [], {
    foco: cheio(LIMITES_DO_TREINO.foco),
    local: cheio(LIMITES_DO_TREINO.local),
    objetivo: cheio(LIMITES_DO_TREINO.objetivo),
    roteiro,
  });
  await treinosDaEquipe(tecnico).guardar(treino, null);
  assert.deepEqual((await cena.atleta.app.verTaticas()).taticas, [tatica]);
  assert.deepEqual((await cena.atleta.app.verTreinos()).bons, [treino]);

  const outra = { ...variante, id: "a-mais" };
  await recusar(
    daEquipe(tecnico).guardar({ ...tatica, id: "a2", variantes: [...variantes, outra] }, null),
    "documento_invalido",
  );
  await recusar(
    treinosDaEquipe(tecnico).guardar(
      { ...treino, id: "t2", roteiro: [...roteiro, { ...roteiro[0], id: "a-mais" }] },
      null,
    ),
    "documento_invalido",
  );
});

test("meio emoji e capa de passo negativo, que o app antigo deixava, não impedem de gravar", async () => {
  const { tecnico } = cena;
  const suja = montarTatica("a1", { nome: "Gol \ud83e", capa: { passo: -1, canto: [0, 0] } });
  await daEquipe(tecnico).guardar(suja, null);
  const [lida] = (await cena.atleta.app.verTaticas()).taticas;
  assert.deepEqual([lida.nome.trim(), lida.capa.passo], ["Gol", 0]);
});

test("uma equipe não mostra o que é da outra, nem o que é do celular", async () => {
  const { tecnico } = cena;
  await comUma();
  await tecnico.app.taticas.taticasNoAparelho.guardar(montarTatica("minha"));
  const verde = valorDe(await tecnico.app.servidor.equipes.criar("Verde"));
  await tecnico.app.entrar(tecnico);
  await tecnico.app.lugar.mudarDeLugar(verde);
  assert.deepEqual(nomesDe(await tecnico.app.verTaticas()), []);
  await tecnico.app.lugar.mudarDeLugar(null);
  assert.deepEqual(nomesDe(await tecnico.app.verTaticas()), ["Tática minha"]);
  await tecnico.app.lugar.mudarDeLugar(cena.equipe);
  assert.deepEqual(nomesDe(await tecnico.app.verTaticas()), ["Tática a1"]);
});

test("o endereço de uma que está em outro lugar da pessoa abre lá, e ela passa a estar lá", async () => {
  const { tecnico } = cena;
  await comUma();
  await tecnico.app.taticas.taticasNoAparelho.guardar(montarTatica("minha"));
  await tecnico.app.lugar.mudarDeLugar(null);
  const naEquipe = await tecnico.app.leitura.lerTaticasDoLugar({ tipo: "tatica", id: "a1" });
  assert.equal(naEquipe.lugar.equipe.id, cena.equipe);
  const noCelular = await tecnico.app.leitura.lerTaticasDoLugar({ tipo: "tatica", id: "minha" });
  assert.equal(noCelular.lugar.equipe, null);
  assert.deepEqual(nomesDe(noCelular), ["Tática minha"]);
  // Uma que ninguém tem deixa a pessoa onde ela está.
  const nenhuma = await tecnico.app.leitura.lerTaticasDoLugar({ tipo: "tatica", id: "nenhuma" });
  assert.equal(nenhuma.lugar.equipe, null);
});

test("outra conta no mesmo aparelho não vê nada da primeira, e o trabalho dela não some", async () => {
  const { tecnico, editor } = cena;
  const { app } = tecnico;
  const { tecnico: partida } = await comUma();
  const estranho = await chegar("Rafa");
  app.mudarRede("fora");
  await recusar(
    daEquipe(tecnico).guardar(montarTatica("a1", { nome: "No ônibus" }), partida),
    "sem_internet",
  );
  app.mudarRede("boa");
  await app.entrar(estranho);
  const lido = await app.verTaticas();
  assert.equal(lido.lugar, null);
  assert.deepEqual(nomesDe(lido), ["No ônibus"], "o rascunho passou para o celular");
  assert.ok(!app.memoria.chaves().some((chave) => chave.includes(cena.equipe)));
  assert.ok(editor);
});

test("quem foi tirado da equipe não fica com nada dela, só com o que não chegou a enviar", async () => {
  const { tecnico, editor } = cena;
  const { editor: partida } = await comUma();
  editor.app.mudarRede("fora");
  const mudada = montarTatica("a1", { nome: "Do Edi" });
  await recusar(daEquipe(editor).guardar(mudada, partida), "sem_internet");
  editor.app.mudarRede("boa");
  valorDe(await tecnico.app.servidor.equipes.remover(cena.equipe, editor.id));
  const lido = await editor.app.verTaticas();
  assert.deepEqual(lido.saida, { motivo: "saiu", equipe: "Azul", resgatados: ["Do Edi"] });
  assert.deepEqual(nomesDe(lido), ["Do Edi"]);
  assert.ok(!editor.app.memoria.chaves().some((chave) => chave.includes(cena.equipe)));
});

/** O editor mudou "a1" sem internet, e depois o banco deixou de aceitar a sessão dele. */
async function cairComPendente() {
  const { editor } = cena;
  const { editor: partida } = await comUma();
  editor.app.mudarRede("fora");
  await recusar(
    daEquipe(editor).guardar(montarTatica("a1", { nome: "Do Edi" }), partida),
    "sem_internet",
  );
  editor.app.mudarRede("boa");
  api.encerrarSessao(editor.chave);
  return { editor, partida, lido: await editor.app.verTaticas() };
}

test("sessão recusada: sai tudo da conta, e o que a equipe não viu espera e sobe de onde partiu", async () => {
  const { editor, partida, lido } = await cairComPendente();
  assert.equal(lido.lugar, null);
  assert.deepEqual(nomesDe(lido), []);
  assert.deepEqual(lido.saida, {
    motivo: "entre de novo",
    equipe: "Azul",
    esperando: ["Do Edi"],
  });
  const guardado = editor.app.memoria.chaves().filter((chave) => chave.includes("equipe:"));
  assert.deepEqual(guardado.sort(), [
    "prancheta:equipe:quem-caiu",
    `prancheta:equipe:rascunho:${cena.equipe}:${editor.id}:tatica:a1`,
    "prancheta:equipe:saida",
  ]);
  assert.ok(!(await editor.app.memoria.getItem("prancheta:equipe:quem-caiu")).includes("Dani"));

  api.abrirSessao(editor);
  await editor.app.entrar(editor);
  const devolta = await editor.app.verTaticas();
  assert.equal(devolta.saida, null);
  assert.equal(devolta.lugar.equipe.id, cena.equipe);
  assert.deepEqual(
    devolta.lugar.rascunhos.map(({ registro, revisao }) => [registro.nome, revisao]),
    [["Do Edi", partida]],
  );
  await editor.app.gravacao.enviarRascunho(alvo(editor, "a1"));
  assert.deepEqual(nomesDe(await cena.tecnico.app.verTaticas()), ["Do Edi"]);
  assert.ok(!editor.app.memoria.chaves().includes("prancheta:equipe:quem-caiu"));
});

test("sessão recusada, e quem entra é outra pessoa da mesma equipe: nada sobe em nome dela", async () => {
  const { editor } = await cairComPendente();
  await editor.app.entrar(cena.atleta);
  const lido = await editor.app.verTaticas();
  assert.deepEqual(lido.lugar.rascunhos, []);
  assert.deepEqual(await rascunhosDe(editor), []);
  assert.deepEqual(
    (await editor.app.taticas.taticasNoAparelho.ler()).taticas.map(({ nome }) => nome),
    ["Do Edi"],
  );
});

test("sessão recusada, e a pessoa prefere não entrar: fica com ela no celular", async () => {
  const { editor } = await cairComPendente();
  assert.equal(await editor.app.lugar.ficarComOQueEspera(), true);
  await editor.app.lugar.dispensarSaida({ motivo: "entre de novo", equipe: "Azul", esperando: [] });
  const lido = await editor.app.verTaticas();
  assert.equal(lido.saida, null);
  assert.deepEqual(nomesDe(lido), ["Do Edi"]);
});

test("tirada da equipe enquanto estava fora: ao entrar, o que ela fez fica no celular, e ela ouve", async () => {
  const { editor } = await cairComPendente();
  valorDe(await cena.tecnico.app.servidor.equipes.remover(cena.equipe, editor.id));
  api.abrirSessao(editor);
  await editor.app.entrar(editor);
  const lido = await editor.app.verTaticas();
  assert.deepEqual(lido.saida, { motivo: "saiu", equipe: "Azul", resgatados: ["Do Edi"] });
  assert.deepEqual(nomesDe(lido), ["Do Edi"]);
});

test("com o aparelho cheio, o rascunho que não cabe no celular não é apagado", async () => {
  const { tecnico, editor } = cena;
  const { editor: partida } = await comUma();
  editor.app.mudarRede("fora");
  await recusar(
    daEquipe(editor).guardar(montarTatica("a1", { nome: "Do Edi" }), partida),
    "sem_internet",
  );
  editor.app.mudarRede("boa");
  valorDe(await tecnico.app.servidor.equipes.remover(cena.equipe, editor.id));
  editor.app.memoria.lotar((chave) => chave.startsWith("prancheta:tatica:"));
  await editor.app.verTaticas();
  assert.equal((await rascunhosDe(editor))[0].registro.nome, "Do Edi");
  // Abriu lugar: na próxima vez que ele vê as equipes, passa.
  editor.app.memoria.lotar(() => false);
  await editor.app.entrar(editor);
  assert.deepEqual(nomesDe(await editor.app.verTaticas()), ["Do Edi"]);
  assert.deepEqual(await rascunhosDe(editor), []);
});

test("a leitura que começou antes de gravar não traz de volta o que já mudou", async () => {
  const { tecnico } = cena;
  const { tecnico: partida } = await comUma();
  let gravou = false;
  tecnico.app.atualizacao.contarGravacao();
  tecnico.app.entrarNoMeio(async (pedido) => {
    if (gravou || pedido !== "ler_treinos") return;
    gravou = true;
    await daEquipe(tecnico).guardar(montarTatica("a1", { nome: "Nova" }), partida);
  });
  await tecnico.app.leitura.atualizarOLugar();
  assert.ok(gravou);
  assert.deepEqual(nomesDe(await tecnico.app.leitura.lerTaticasDoLugar()), ["Nova"]);
});

test("ir de uma tela a outra não busca a equipe de novo, e gravar faz buscar", async () => {
  const { tecnico } = cena;
  const { tecnico: partida } = await comUma();
  const buscas = () => tecnico.app.pedidos.filter((pedido) => pedido === "ler_taticas").length;
  await tecnico.app.verTaticas();
  const antes = buscas();
  await tecnico.app.leitura.atualizarOLugar();
  assert.equal(buscas(), antes);
  await daEquipe(tecnico).guardar(montarTatica("a1", { nome: "Nova" }), partida);
  await tecnico.app.leitura.atualizarOLugar();
  assert.equal(buscas(), antes + 1);
});
