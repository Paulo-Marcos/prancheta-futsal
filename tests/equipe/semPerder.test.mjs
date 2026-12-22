// O que a pessoa fez, quando tudo dá errado: aparelho cheio, mudança no meio do envio, outra coisa com
// o mesmo id. Em todos, o trabalho dela continua em algum lugar em que ela o acha.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { criarApi } from "./apoio/api.mjs";
import { montarAparelho, recusar, valorDe } from "./apoio/cena.mjs";
import { montarTatica, montarTreino } from "./apoio/exemplos.mjs";

let api;
let rodada = 0;
let pessoa;
let app;
let equipe;

before(async () => {
  api = await criarApi();
});
after(() => api.fechar());
beforeEach(async () => {
  rodada++;
  pessoa = await api.cadastrar("Dani", `s${rodada}@exemplo.test`);
  app = await montarAparelho(api, pessoa);
  equipe = valorDe(await app.servidor.equipes.criar("Azul"));
  await app.entrar(pessoa);
});

const TATICAS = "prancheta:tatica:";
const RASCUNHOS = "prancheta:equipe:rascunho:";
const cheioPara = (comeco) => app.memoria.lotar((chave) => chave.startsWith(comeco));
const alvo = (id, tipo = "tatica") => ({ equipeId: equipe, tipo, id });
const guardar = (tatica, revisao = null) =>
  app.porLugar.taticasDoLugar(equipe).guardar(tatica, revisao);
const nomesDosRascunhos = async () =>
  (await app.rascunhos.listarRascunhos(equipe)).map(({ registro }) => registro.nome);
const noCelular = async () => (await app.taticas.taticasNoAparelho.ler()).taticas;
async function deixarPendente(...registros) {
  app.mudarRede("fora");
  for (const registro of registros) {
    const lugar =
      "roteiro" in registro
        ? app.porLugar.treinosDoLugar(equipe)
        : app.porLugar.taticasDoLugar(equipe);
    await recusar(lugar.guardar(registro, null), "sem_internet");
  }
  app.mudarRede("boa");
}

test("sem lugar para o rascunho e sem internet, não diz que ficou guardado", async () => {
  cheioPara(RASCUNHOS);
  app.mudarRede("fora");
  await assert.rejects(guardar(montarTatica("a1")), { name: "QuotaExceededError" });
});

test("sem lugar para o rascunho e com internet, grava na equipe do mesmo jeito", async () => {
  cheioPara(RASCUNHOS);
  await guardar(montarTatica("a1"));
  assert.equal((await app.verTaticas()).taticas.length, 1);
});

test("passar para o celular cheio falha e o rascunho fica", async () => {
  await deixarPendente(montarTatica("a1"));
  cheioPara(TATICAS);
  await assert.rejects(app.gravacao.passarParaOCelular(alvo("a1")));
  assert.deepEqual(await nomesDosRascunhos(), ["Tática a1"]);
});

test("virar cópia sem lugar para ela falha e a original fica", async () => {
  await deixarPendente(montarTatica("a1"));
  for (const erro of ["QuotaExceededError", "SecurityError"]) {
    app.memoria.lotar((chave) => chave.startsWith(RASCUNHOS), erro);
    await assert.rejects(app.gravacao.virarCopia(alvo("a1")));
    assert.deepEqual(await nomesDosRascunhos(), ["Tática a1"], erro);
  }
});

test("o que mudou enquanto o anterior subia continua pendente", async () => {
  await deixarPendente(montarTatica("a1"));
  app.entrarNoMeio(async (pedido) => {
    if (pedido !== "gravar_tatica") return;
    await app.rascunhos.guardarRascunho(equipe, {
      tipo: "tatica",
      registro: montarTatica("a1", { nome: "Mais nova" }),
      revisao: null,
      pronto: false,
    });
  });
  await app.gravacao.enviarRascunho(alvo("a1"));
  assert.deepEqual(await nomesDosRascunhos(), ["Mais nova"]);
});

test("o estudo que mudou enquanto subia continua pendente", async () => {
  await guardar(montarTatica("a1"));
  const { marcar } = app.porLugar.taticasDoLugar(equipe);
  await marcar("estudo", "a1", true);
  let mudou = false;
  app.entrarNoMeio(async (pedido) => {
    if (pedido !== "estudo" || mudou) return;
    mudou = true;
    await marcar("estudo", "a1", false);
  });
  await app.verTaticas();
  assert.ok(mudou);
  assert.ok(!(await app.verTaticas()).marcas.estudadas.has("a1"));
  const linhas = await api.admin("select 1 from prancheta.estudo where equipe_id = $1", [equipe]);
  assert.equal(linhas.length, 0);
});

test("o estudo que não subiu continua pendente", async () => {
  await guardar(montarTatica("a1"));
  await app.verTaticas();
  await app.porLugar.taticasDoLugar(equipe).marcar("estudo", "a1", true);
  app.entrarNoMeio((pedido) => {
    if (pedido === "estudo") throw new TypeError("Failed to fetch");
  });
  assert.ok((await app.verTaticas()).marcas.estudadas.has("a1"));
  app.entrarNoMeio(null);
  await app.verTaticas();
  const linhas = await api.admin("select 1 from prancheta.estudo where equipe_id = $1", [equipe]);
  assert.equal(linhas.length, 1);
});

test("resgatar não passa por cima do que o celular já tem com o mesmo id", async () => {
  const minha = montarTatica("a1", { nome: "A do celular" });
  const meuTreino = montarTreino("t1", [], { foco: "O do celular" });
  await app.taticas.taticasNoAparelho.guardar(minha);
  await app.treinos.treinosNoAparelho.guardar(meuTreino);
  // Uma que este app não consegue abrir também não pode ser coberta.
  await app.memoria.setItem(`${TATICAS}a2`, "não abre");
  await deixarPendente(
    montarTatica("a1", { nome: "A da equipe" }),
    montarTatica("a2", { nome: "Outra" }),
    montarTreino("t1", [], { foco: "O da equipe" }),
  );
  for (const [id, tipo] of [["a1"], ["a2"], ["t1", "treino"]]) {
    assert.equal(await app.gravacao.passarParaOCelular(alvo(id, tipo)), true);
  }
  const taticas = await noCelular();
  assert.deepEqual(
    taticas.find(({ id }) => id === "a1"),
    minha,
  );
  assert.equal(await app.memoria.getItem(`${TATICAS}a2`), "não abre");
  assert.deepEqual(taticas.map(({ nome }) => nome).sort(), [
    "A da equipe (cópia)",
    "A do celular",
    "Outra (cópia)",
  ]);
  const { bons } = await app.treinos.treinosNoAparelho.ler();
  assert.deepEqual(bons.map(({ foco }) => foco).sort(), ["O da equipe", "O do celular"]);
});

test("a sessão venceu com o celular cheio: nada se apaga, e ficar com a tática espera caber", async () => {
  await deixarPendente(montarTatica("a1"));
  cheioPara(TATICAS);
  api.encerrarSessao(pessoa.chave);
  await app.verTaticas();
  assert.equal(await app.lugar.ficarComOQueEspera(), false);
  assert.deepEqual(await nomesDosRascunhos(), ["Tática a1"]);
  app.memoria.lotar(() => false);
  assert.equal(await app.lugar.ficarComOQueEspera(), true);
  assert.deepEqual(
    (await noCelular()).map(({ nome }) => nome),
    ["Tática a1"],
  );
});

test("sem lugar para anotar de quem é, o rascunho fica e não sobe em nome de ninguém", async () => {
  await deixarPendente(montarTatica("a1"));
  cheioPara("prancheta:equipe:quem-caiu");
  api.encerrarSessao(pessoa.chave);
  await app.verTaticas();
  assert.deepEqual(await nomesDosRascunhos(), ["Tática a1"]);
  api.abrirSessao(pessoa);
  await app.entrar(pessoa);
  assert.deepEqual(await nomesDosRascunhos(), []);
  assert.deepEqual(
    (await noCelular()).map(({ nome }) => nome),
    ["Tática a1"],
  );
});
