// Levar do celular para a equipe: nada se perde do celular, nada da equipe é coberto, e repetir não
// duplica, nem quando a rede cai no meio.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { criarApi } from "./apoio/api.mjs";
import { montarAparelho, valorDe } from "./apoio/cena.mjs";
import { montarTatica, montarTreino } from "./apoio/exemplos.mjs";

let api;
let rodada = 0;
let app;
let equipe;
let pessoa;

before(async () => {
  api = await criarApi();
});
after(() => api.fechar());
beforeEach(async () => {
  rodada++;
  pessoa = await api.cadastrar("Dani", `l${rodada}@exemplo.test`);
  app = await montarAparelho(api, pessoa);
  equipe = valorDe(await app.servidor.equipes.criar("Azul"));
  await app.entrar(pessoa);
});

const dela = () => ({ equipeId: equipe, pessoaId: pessoa.id });
const marcar = (taticas, treinos = []) => ({
  taticas: new Set(taticas),
  treinos: new Set(treinos),
});
const levar = (marcados) => app.levar.levar(dela(), marcados, () => {});
const noCelular = async (...registros) => {
  for (const registro of registros) {
    const guardou =
      "roteiro" in registro
        ? await app.treinos.treinosNoAparelho.guardar(registro)
        : await app.taticas.taticasNoAparelho.guardar(registro);
    assert.ok(guardou, registro.id);
  }
};
const lerEquipe = async () => ({
  taticas: (await app.verTaticas()).taticas,
  treinos: (await app.verTreinos()).bons,
});
const porQues = (faltaram) => faltaram.map(({ porQue }) => porQue);
const idsDe = (registros) => registros.map(({ id }) => id).sort();

test("o treino leva junto a tática que cita, e o celular fica como estava", async () => {
  await noCelular(montarTatica("a1"), montarTatica("a2"), montarTreino("t1", [montarTatica("a1")]));
  const antes = app.memoria.chaves().filter((chave) => !chave.startsWith("prancheta:equipe:"));
  const { faltaram } = await levar(marcar([], ["t1"]));
  assert.deepEqual(faltaram, []);
  const la = await lerEquipe();
  assert.deepEqual([idsDe(la.taticas), idsDe(la.treinos)], [["a1"], ["t1"]]);
  const depois = app.memoria.chaves().filter((chave) => !chave.startsWith("prancheta:equipe:"));
  assert.deepEqual(depois, antes);
});

test("levar tudo outra vez não manda nada", async () => {
  await noCelular(montarTatica("a1"), montarTreino("t1", [montarTatica("a1")]));
  await levar(marcar(["a1"], ["t1"]));
  const { eram } = await levar(marcar(["a1"], ["t1"]));
  assert.deepEqual(eram, []);
  const la = await lerEquipe();
  assert.deepEqual([la.taticas.length, la.treinos.length], [1, 1]);
});

test("a rede cai no meio: diz o que faltou, e tentar de novo leva só isso", async () => {
  await noCelular(montarTatica("a1"), montarTatica("a2"), montarTreino("t1", [montarTatica("a1")]));
  let gravadas = 0;
  app.entrarNoMeio((pedido) => {
    if (pedido === "gravar_tatica" && ++gravadas === 2) throw new TypeError("Failed to fetch");
  });
  const { faltaram } = await levar(marcar(["a1", "a2"], ["t1"]));
  assert.equal(faltaram.length, 2);
  assert.ok(porQues(faltaram).includes("sem_internet"));
  app.entrarNoMeio(null);
  assert.deepEqual((await levar(marcar(["a1", "a2"], ["t1"]))).faltaram, []);
  const la = await lerEquipe();
  assert.deepEqual([idsDe(la.taticas), idsDe(la.treinos)], [["a1", "a2"], ["t1"]]);
});

test("a resposta que não voltou não faz ir duas vezes", async () => {
  await noCelular(montarTatica("a1"));
  app.entrarNoMeio((pedido) => pedido === "gravar_tatica" && app.mudarRede("sem resposta"));
  assert.deepEqual(porQues((await levar(marcar(["a1"]))).faltaram), ["sem_internet"]);
  app.entrarNoMeio(null);
  app.mudarRede("boa");
  assert.deepEqual((await levar(marcar(["a1"]))).eram, []);
  assert.deepEqual(idsDe((await lerEquipe()).taticas), ["a1"]);
});

test("o id que a equipe já tem com outra coisa vai com id novo, e o treino aponta para ele", async () => {
  const daEquipe = montarTatica("a1", { nome: "Da equipe" });
  await app.porLugar.taticasDoLugar(dela()).guardar(daEquipe, null);
  await noCelular(
    montarTatica("a1", { nome: "Do celular" }),
    montarTreino("t1", [montarTatica("a1")]),
  );
  await levar(marcar([], ["t1"]));
  const { taticas, treinos } = await lerEquipe();
  assert.deepEqual(
    taticas.find(({ id }) => id === "a1"),
    daEquipe,
  );
  const levada = taticas.find(({ nome }) => nome === "Do celular");
  assert.notEqual(levada.id, "a1");
  assert.equal(treinos[0].roteiro[0].tatica.id, levada.id);
  // E repetir reconhece as duas, mesmo com outro id.
  assert.deepEqual((await levar(marcar(["a1"], ["t1"]))).eram, []);
});

test("a que a equipe apagou não volta com o treino que a cita, só se a pessoa marcar", async () => {
  await noCelular(montarTatica("a1"), montarTreino("t1", [montarTatica("a1")]));
  await levar(marcar(["a1"]));
  await app.verTaticas();
  assert.equal(await app.porLugar.taticasDoLugar(dela()).apagar("a1"), "apagou");
  await levar(marcar([], ["t1"]));
  let la = await lerEquipe();
  assert.deepEqual([idsDe(la.taticas), idsDe(la.treinos)], [[], ["t1"]]);
  await levar(marcar(["a1"]));
  la = await lerEquipe();
  assert.deepEqual(idsDe(la.taticas), ["a1"]);
});

test("a tática que não entrou segura o treino que a cita, e só ele", async () => {
  await noCelular(
    montarTatica("a1"),
    montarTreino("t1", [montarTatica("a1")]),
    montarTreino("t2", [], { dia: "2030-05-11" }),
  );
  let chegou = false;
  app.entrarNoMeio(async (pedido) => {
    if (pedido !== "gravar_tatica" || chegou) return;
    chegou = true;
    // Outra pessoa põe outra coisa com o mesmo id, entre a leitura e o envio.
    const outra = montarTatica("a1", { nome: "De outra pessoa" });
    valorDe(await app.servidor.conteudoDe(pessoa.id).gravarTatica(equipe, outra, null));
  });
  const { faltaram } = await levar(marcar([], ["t1", "t2"]));
  assert.deepEqual(
    faltaram.map(({ de, porQue }) => [de, porQue]),
    [
      ["a1", "mudou_no_servidor"],
      ["t1", "falta_tatica"],
    ],
  );
  app.entrarNoMeio(null);
  assert.deepEqual(idsDe((await lerEquipe()).treinos), ["t2"]);
  assert.deepEqual((await levar(marcar([], ["t1"]))).faltaram, []);
  const { taticas, treinos } = await lerEquipe();
  assert.equal(taticas.length, 2);
  const citada = treinos.find(({ id }) => id === "t1").roteiro[0].tatica.id;
  assert.equal(taticas.find(({ id }) => id === citada).nome, "Tática a1");
});

test("sem ver o que a equipe tem agora, não leva nada", async () => {
  await noCelular(montarTatica("a1"));
  app.mudarRede("fora");
  assert.deepEqual(await levar(marcar(["a1"])), { falha: "sem_internet" });
  app.mudarRede("boa");
  assert.deepEqual((await lerEquipe()).taticas, []);
});

test("acima do limite, as que couberam ficam e o resto continua no celular", async () => {
  await api.guardarTrabalho(equipe, 499, 0);
  await noCelular(montarTatica("a1"), montarTatica("a2"), montarTatica("a3"));
  const { faltaram } = await levar(marcar(["a1", "a2", "a3"]));
  assert.deepEqual(porQues(faltaram), ["limite_atingido", "limite_atingido"]);
  assert.equal((await app.taticas.taticasNoAparelho.ler()).taticas.length, 3);
});

test("nome com mais de 80 letras não segura os outros nem encolhe; encurtado, vai com o treino", async () => {
  const comprido = "Saída de pressão ".repeat(6).trim();
  assert.ok(comprido.length > 80);
  const minha = montarTatica("a1", { nome: comprido });
  await noCelular(minha, montarTatica("a2"), montarTreino("t1", [minha]), montarTreino("t2"));
  const { eram, faltaram } = await levar(marcar(["a1", "a2"], ["t1", "t2"]));
  assert.equal(eram.length, 4);
  assert.deepEqual(
    faltaram.map(({ de, nome, porQue }) => [de, nome, porQue]),
    [
      ["a1", comprido, "nome_comprido"],
      ["t1", faltaram[1].nome, "falta_tatica"],
    ],
  );
  const la = await lerEquipe();
  assert.deepEqual([idsDe(la.taticas), idsDe(la.treinos)], [["a2"], ["t2"]]);
  // O que não foi não conta como levado: senão pareceria que a equipe o apagou.
  const { lido } = await app.levar.lerParaLevar(equipe);
  assert.deepEqual([...lido.onde.daEquipe.levadas].sort(), ["a2", "t2"]);
  await noCelular({ ...minha, nome: "Saída curta" });
  assert.deepEqual((await levar(marcar(["a1"], ["t1"]))).faltaram, []);
  const { treinos } = await lerEquipe();
  assert.equal(treinos.find(({ id }) => id === "t1").roteiro[0].tatica.nome, "Saída curta");
  assert.deepEqual((await levar(marcar(["a1"], ["t1"]))).eram, []);
});

test("o que o banco recusa sem dizer por quê também não segura os outros", async () => {
  const [variante] = montarTatica("a1").variantes;
  const variantes = [{ ...variante, nome: "v".repeat(90) }];
  // A recusada vai no meio, para haver uma boa depois dela.
  await noCelular(montarTatica("a1"), montarTatica("a2", { variantes }), montarTatica("a3"));
  const { faltaram } = await levar(marcar(["a1", "a2", "a3"]));
  assert.deepEqual(
    faltaram.map(({ de, porQue }) => [de, porQue]),
    [["a2", "defeito"]],
  );
  assert.deepEqual(idsDe((await lerEquipe()).taticas), ["a1", "a3"]);
});

test("um que o banco recusa não segura os outros", async () => {
  const [variante] = montarTatica("a1").variantes;
  const variantes = Array.from({ length: 21 }, (_, i) => ({ ...variante, id: `variante-${i}` }));
  await noCelular(montarTatica("a1", { variantes }), montarTatica("a2"));
  const { faltaram } = await levar(marcar(["a1", "a2"]));
  assert.deepEqual(
    faltaram.map(({ de, porQue }) => [de, porQue]),
    [["a1", "documento_invalido"]],
  );
  assert.deepEqual(idsDe((await lerEquipe()).taticas), ["a2"]);
});
