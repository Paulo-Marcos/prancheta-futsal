// O que a pessoa fez, quando tudo dá errado: aparelho cheio, mudança no meio do envio, outra coisa com
// o mesmo id. Em todos, o trabalho dela continua em algum lugar em que ela o acha.
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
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
const dela = () => ({ equipeId: equipe, pessoaId: pessoa.id });
const alvo = (id, tipo = "tatica") => ({ ...dela(), tipo, id });
const guardar = (tatica, revisao = null) =>
  app.porLugar.taticasDoLugar(dela()).guardar(tatica, revisao);
const nomesDosRascunhos = async () =>
  (await app.rascunhos.listarRascunhos(dela())).map(({ registro }) => registro.nome);
const noCelular = async () => (await app.taticas.taticasNoAparelho.ler()).taticas;
async function deixarPendente(...registros) {
  app.mudarRede("fora");
  for (const registro of registros) {
    const lugar =
      "roteiro" in registro
        ? app.porLugar.treinosDoLugar(dela())
        : app.porLugar.taticasDoLugar(dela());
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
  // Na navegação privada a recusa vem sem dizer que falta espaço.
  app.memoria.lotar((chave) => chave.startsWith(TATICAS), "SecurityError");
  assert.equal(await app.gravacao.passarParaOCelular(alvo("a1")), false);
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
    await app.rascunhos.guardarRascunho(dela(), {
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
  const { marcar } = app.porLugar.taticasDoLugar(dela());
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
  await app.porLugar.taticasDoLugar(dela()).marcar("estudo", "a1", true);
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

test("sem lugar para anotar quem saiu, o rascunho não some nem sobe: passa para o celular", async () => {
  await deixarPendente(montarTatica("a1"));
  cheioPara("prancheta:equipe:quem-caiu");
  api.encerrarSessao(pessoa.chave);
  await app.verTaticas();
  assert.deepEqual(await nomesDosRascunhos(), []);
  const nomes = async () => (await noCelular()).map(({ nome }) => nome);
  assert.deepEqual(await nomes(), ["Tática a1"]);
  api.abrirSessao(pessoa);
  await app.entrar(pessoa);
  assert.deepEqual(await nomes(), ["Tática a1"]);
});

test("quem fechou o app com o nome apagado também fica com o desenho", async () => {
  await app.rascunhos.guardarRascunho(dela(), {
    tipo: "tatica",
    registro: montarTatica("a1", { nome: "" }),
    revisao: null,
    pronto: false,
  });
  assert.equal(await app.lugar.ficarComOQueEspera(), true);
  assert.deepEqual(
    (await noCelular()).map(({ nome }) => nome),
    ["Sem nome"],
  );
});

test("com o nome apagado e outra no mesmo lugar, a cópia ainda tem nome", async () => {
  await app.taticas.taticasNoAparelho.guardar(montarTatica("a1"));
  await app.rascunhos.guardarRascunho(dela(), {
    tipo: "tatica",
    registro: montarTatica("a1", { nome: "" }),
    revisao: null,
    pronto: false,
  });
  assert.equal(await app.lugar.ficarComOQueEspera(), true);
  const nomes = (await noCelular()).map(({ nome }) => nome).sort();
  assert.deepEqual(nomes, ["Sem nome (cópia)", "Tática a1"]);
});

test("sair de uma equipe só apaga o que estava no aviso dela", async () => {
  await deixarPendente(montarTatica("a1"), montarTatica("a2"));
  const azul = equipe;
  const verde = valorDe(await app.servidor.equipes.criar("Verde"));
  await app.entrar(pessoa);
  await app.rascunhos.guardarRascunho(
    { equipeId: verde, pessoaId: pessoa.id },
    { tipo: "tatica", registro: montarTatica("v1"), revisao: null, pronto: true },
  );
  const avisados = (await app.resgate.listarPendentes(pessoa.id)).filter(({ id }) => id === "a1");
  valorDe(await app.servidor.equipes.excluir(azul));
  await app.lugar.deixarEquipe({ equipeId: azul, pessoaId: pessoa.id }, avisados);
  const restam = await app.rascunhos.acharRascunhos();
  assert.deepEqual(
    restam.map(({ equipeId, id }) => [equipeId, id]).sort(),
    [
      [azul, "a2"],
      [verde, "v1"],
    ].sort(),
  );
  // A outra da equipe deixada ninguém disse que se perderia.
  await app.leitura.lerTaticasDoLugar();
  assert.deepEqual(
    (await noCelular()).map(({ id }) => id),
    ["a2"],
  );
  assert.deepEqual(
    (await app.rascunhos.acharRascunhos()).map(({ id }) => id),
    ["v1"],
  );
});

test("sair de uma equipe sem ninguém mais dentro também esquece tudo dela", async () => {
  valorDe(await app.servidor.conteudoDe(pessoa.id).gravarTatica(equipe, montarTatica("a1"), null));
  await app.verTaticas();
  await app.memoria.porDireto(`prancheta:equipe:levadas:${equipe}`, '["a1"]');
  const daEquipe = () => app.memoria.chaves().filter((chave) => chave.includes(equipe));
  assert.equal(daEquipe().length, 2);
  // A sessão saiu enquanto o servidor respondia.
  await app.memoria.removeItem("prancheta:equipe:sessao");
  await app.lugar.deixarEquipe(dela(), []);
  assert.deepEqual(daEquipe(), []);
});

describe("o que não coube no celular", () => {
  /** Tirada da equipe com uma tática por enviar e o celular sem espaço. */
  async function sairSemEspaco() {
    const dono = await api.cadastrar("Rafa", `d${rodada}@exemplo.test`);
    const doDono = await montarAparelho(api, dono);
    equipe = valorDe(await doDono.servidor.equipes.criar("Verde"));
    const { codigo } = valorDe(await doDono.servidor.equipes.convidar(equipe, "editor", 7));
    valorDe(await app.servidor.equipes.aceitarConvite(codigo));
    await app.entrar(pessoa);
    await app.lugar.mudarDeLugar(equipe);
    await app.verTaticas();
    await deixarPendente(montarTatica("a1"));
    valorDe(await doDono.servidor.equipes.remover(equipe, pessoa.id));
    cheioPara(TATICAS);
    return app.verTaticas();
  }

  test("o aviso de que ela saiu da equipe diz, até caber", async () => {
    const { saida } = await sairSemEspaco();
    assert.deepEqual(saida, {
      motivo: "saiu",
      equipe: "Verde",
      resgatados: [],
      semLugar: ["Tática a1"],
    });
    app.memoria.lotar(() => false);
    const depois = await app.verTaticas();
    assert.deepEqual(depois.saida, { motivo: "saiu", equipe: "Verde", resgatados: ["Tática a1"] });
    assert.deepEqual(await nomesDosRascunhos(), []);
  });

  test("sair da conta sem ter sido avisada não o apaga; avisada, apaga", async () => {
    const { saida } = await sairSemEspaco();
    await app.lugar.dispensarSaida(saida);
    assert.equal((await app.verTaticas()).saida, null);
    const pendentes = await app.resgate.listarPendentes(pessoa.id);
    assert.deepEqual(
      pendentes.map(({ nome }) => nome),
      ["Tática a1"],
    );
    await app.daConta.apagarDaConta();
    assert.deepEqual(await nomesDosRascunhos(), ["Tática a1"]);
    await app.daConta.apagarDaConta(pendentes.map(({ chave }) => chave));
    assert.deepEqual(await nomesDosRascunhos(), []);
  });

  test("sem ninguém dentro, a lista diz que falta lugar, e guarda assim que houver", async () => {
    await deixarPendente(montarTatica("a1"));
    await app.daConta.apagarDaConta();
    cheioPara(TATICAS);
    const { saida } = await app.leitura.lerTaticasDoLugar();
    assert.deepEqual(saida, { motivo: "não coube", semLugar: ["Tática a1"] });
    app.memoria.lotar(() => false);
    const depois = await app.leitura.lerTaticasDoLugar();
    assert.equal(depois.saida, null);
    assert.deepEqual(
      depois.taticas.map(({ nome }) => nome),
      ["Tática a1"],
    );
  });

  test("a que este app não abre entra no aviso de sair, e não é apagada sem ele", async () => {
    const chave = `${RASCUNHOS}${equipe}:${pessoa.id}:tatica:z9`;
    await app.memoria.setItem(chave, "não abre");
    const pendentes = await app.resgate.listarPendentes(pessoa.id);
    assert.deepEqual(
      pendentes.map(({ nome, chave: onde }) => [nome, onde]),
      [["uma tática que não abre", chave]],
    );
    valorDe(await app.servidor.equipes.excluir(equipe));
    await app.lugar.deixarEquipe({ equipeId: equipe, pessoaId: pessoa.id }, []);
    await app.leitura.lerTaticasDoLugar();
    assert.equal(await app.memoria.getItem(chave), "não abre");
  });
});
