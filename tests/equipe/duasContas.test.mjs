// Duas pessoas da mesma equipe no mesmo celular, uma aba para cada. O que uma fez não sobe em nome da
// outra, não aparece para a outra e não some.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { criarApi } from "./apoio/api.mjs";
import { montarAparelho, recusar, valorDe } from "./apoio/cena.mjs";
import { montarTatica, montarTreino } from "./apoio/exemplos.mjs";

let api;
let rodada = 0;
let app;
let dani;
let edi;
let equipe;
let revisoes;

before(async () => {
  api = await criarApi();
});
after(() => api.fechar());

/** A Dani abriu a equipe na primeira aba. */
beforeEach(async () => {
  rodada++;
  dani = await api.cadastrar("Dani", `c${rodada}-dani@exemplo.test`);
  edi = await api.cadastrar("Edi", `c${rodada}-edi@exemplo.test`);
  app = await montarAparelho(api, dani);
  equipe = valorDe(await app.servidor.equipes.criar("Azul"));
  const { codigo } = valorDe(await app.servidor.equipes.convidar(equipe, "editor", 7));
  const doEdi = await montarAparelho(api, edi);
  valorDe(await doEdi.servidor.equipes.aceitarConvite(codigo));
  await app.entrar(dani);
  await taticasDe(dani).guardar(montarTatica("a1"), null);
  await treinosDe(dani).guardar(montarTreino("t1"), null);
  revisoes = {
    a1: (await app.verTaticas()).lugar.revisoes.get("a1"),
    t1: (await app.verTreinos()).lugar.revisoes.get("t1"),
  };
});

const QUEM_CAIU = "prancheta:equipe:quem-caiu";
const SESSAO = "prancheta:equipe:sessao";
const ESTUDOS = "prancheta:equipe:estudo:";
const emNomeDe = ({ id }) => ({ equipeId: equipe, pessoaId: id });
const taticasDe = (pessoa) => app.porLugar.taticasDoLugar(emNomeDe(pessoa));
const treinosDe = (pessoa) => app.porLugar.treinosDoLugar(emNomeDe(pessoa));
const rascunhosDe = async (pessoa) =>
  (await app.rascunhos.listarRascunhos(emNomeDe(pessoa))).map(({ registro }) => registro.id);
/** Na outra aba, a Dani sai e o Edi entra. */
async function trocarDeConta() {
  await app.daConta.apagarDaConta();
  app.copiasSemLugar.esquecerCopias();
  await app.entrar(edi);
}
const noBanco = async (tabela) =>
  (
    await api.admin(
      `select to_jsonb(l) as linha from prancheta.${tabela} l where equipe_id = $1 order by 1`,
      [equipe],
    )
  ).map(({ linha }) => linha);

test("nada do que a aba da Dani manda sobe depois que o Edi entrou", async () => {
  const antes = [await noBanco("tatica"), await noBanco("treino"), await noBanco("estudo")];
  await app.taticas.taticasNoAparelho.guardar(montarTatica("m1"));
  await trocarDeConta();
  const mudada = montarTatica("a1", { nome: "Da Dani" });
  const recusa = await recusar(taticasDe(dani).guardar(mudada, revisoes.a1), "outra_conta");
  assert.equal(recusa.rascunho.nome, "Da Dani");
  await recusar(
    treinosDe(dani).guardar(montarTreino("t1", [], { foco: "Da Dani" }), revisoes.t1),
    "outra_conta",
  );
  await recusar(taticasDe(dani).criar(montarTatica("n1")), "outra_conta");
  await recusar(treinosDe(dani).criar(montarTreino("n2")), "outra_conta");
  await recusar(taticasDe(dani).marcar("arquivo", "a1", true), "outra_conta");
  await app.verTaticas();
  await recusar(taticasDe(dani).apagar("a1"), "outra_conta");
  await app.verTreinos();
  await recusar(
    treinosDe(dani).mudar({ id: "t1" }, (treino) => ({ ...treino, cancelado: true })),
    "outra_conta",
  );
  await taticasDe(dani).marcar("estudo", "a1", true);
  await app.verTaticas();
  const marcados = { taticas: new Set(["m1"]), treinos: new Set() };
  const { faltaram } = await app.levar.levar(emNomeDe(dani), marcados, () => {});
  assert.deepEqual(
    faltaram.map(({ de, porQue }) => [de, porQue]),
    [["m1", "outra_conta"]],
  );
  const depois = [await noBanco("tatica"), await noBanco("treino"), await noBanco("estudo")];
  assert.deepEqual(depois, antes);
});

test("o que a Dani ainda digita não vira pendente do Edi: vai para o celular", async () => {
  await trocarDeConta();
  await app.rascunhos.guardarRascunho(emNomeDe(dani), {
    tipo: "tatica",
    registro: montarTatica("a1", { nome: "Da Dani" }),
    revisao: revisoes.a1,
    pronto: false,
  });
  const { lugar } = await app.verTaticas();
  assert.equal(lugar.pessoaId, edi.id);
  assert.deepEqual(lugar.rascunhos, []);
  assert.deepEqual(await rascunhosDe(edi), []);
  assert.deepEqual(await rascunhosDe(dani), []);
  const { taticas } = await app.taticas.taticasNoAparelho.ler();
  assert.deepEqual(
    taticas.map(({ nome }) => nome),
    ["Da Dani"],
  );
});

test("cada uma tem o seu rascunho da mesma tática, e um não cobre o outro", async () => {
  await trocarDeConta();
  const guardar = (pessoa, nome) =>
    app.rascunhos.guardarRascunho(emNomeDe(pessoa), {
      tipo: "tatica",
      registro: montarTatica("a1", { nome }),
      revisao: revisoes.a1,
      pronto: true,
    });
  await guardar(dani, "Da Dani");
  await guardar(edi, "Do Edi");
  const { lugar } = await app.verTaticas();
  assert.deepEqual(
    lugar.rascunhos.map(({ registro }) => registro.nome),
    ["Do Edi"],
  );
  assert.deepEqual(
    (await app.taticas.taticasNoAparelho.ler()).taticas.map(({ nome }) => nome),
    ["Da Dani"],
  );
});

test("o estudo que não subiu espera a mesma pessoa voltar, e não conta para quem entrou", async () => {
  app.mudarRede("fora");
  await taticasDe(dani).marcar("estudo", "a1", true);
  app.mudarRede("boa");
  api.encerrarSessao(dani.chave);
  await app.verTaticas();
  await app.entrar(edi);
  assert.ok(!(await app.verTaticas()).marcas.estudadas.has("a1"));
  assert.deepEqual(await noBanco("estudo"), []);
  api.abrirSessao(dani);
  await app.entrar(dani);
  assert.ok((await app.verTaticas()).marcas.estudadas.has("a1"));
  assert.deepEqual(
    (await noBanco("estudo")).map(({ pessoa_id: quem }) => quem),
    [dani.id],
  );
});

test("a conta trocou no meio da subida dos estudos: o segundo não vai em nome de quem entrou", async () => {
  await taticasDe(dani).guardar(montarTatica("a2"), null);
  app.mudarRede("fora");
  await taticasDe(dani).marcar("estudo", "a1", true);
  await taticasDe(dani).marcar("estudo", "a2", true);
  app.mudarRede("boa");
  let trocou = false;
  app.entrarNoMeio(async (pedido) => {
    if (pedido !== "estudo" || trocou) return;
    trocou = true;
    await app.trocarSessao(edi);
  });
  await app.leitura.atualizarOLugar();
  assert.ok(trocou);
  const quem = (await noBanco("estudo")).map(({ pessoa_id: pessoa }) => pessoa);
  assert.ok(quem.length <= 1, "só o que já estava saindo");
});

test("o treino cancelado continua cancelado quando a pessoa troca pelo dela, e ela é avisada", async () => {
  const { app: doEdi } = { app: await montarAparelho(api, edi) };
  await doEdi.entrar(edi);
  const doEdiTreinos = doEdi.porLugar.treinosDoLugar(emNomeDe(edi));
  const [treino] = (await doEdi.verTreinos()).bons;
  await doEdiTreinos.mudar(treino, (este) => ({ ...este, cancelado: true }));
  const meu = montarTreino("t1", [], { foco: "Da Dani" });
  const recusa = await recusar(treinosDe(dani).guardar(meu, revisoes.t1), "mudou_no_servidor");
  assert.equal(recusa.cancelado, true);
  await app.gravacao.trocarPelaMinha({ ...emNomeDe(dani), tipo: "treino", id: "t1" });
  const [final] = (await doEdi.verTreinos()).bons;
  assert.deepEqual([final.foco, final.cancelado], ["Da Dani", true]);
});

test("só diz que cancelaram quando foi só isso que mudou desde que ela abriu o treino", async () => {
  const doEdi = await montarAparelho(api, edi);
  await doEdi.entrar(edi);
  const mudar = async (mudanca) => {
    const [treino] = (await doEdi.verTreinos()).bons;
    const treinos = doEdi.porLugar.treinosDoLugar(emNomeDe(edi));
    await treinos.mudar(treino, (este) => ({ ...este, ...mudanca }));
  };
  const tentar = async (revisao) =>
    recusar(
      treinosDe(dani).guardar(montarTreino("t1", [], { foco: "Da Dani" }), revisao),
      "mudou_no_servidor",
    );
  await mudar({ local: "Outra quadra" });
  // A cópia dela já é de depois dessa mudança; o que ela editava, não.
  const deAgora = (await app.verTreinos()).lugar.revisoes.get("t1");
  await mudar({ cancelado: true });
  const recusa = await tentar(revisoes.t1);
  assert.deepEqual([recusa.cancelado, recusa.soCancelou], [true, false]);
  await mudar({ cancelado: undefined });
  const antes = (await app.verTreinos()).lugar.revisoes.get("t1");
  assert.notEqual(antes, deAgora);
  await mudar({ cancelado: true });
  const outra = await tentar(antes);
  assert.deepEqual([outra.cancelado, outra.soCancelou], [true, true]);
});

test("a recusa só diz que o papel mudou quando mudou, e que ela saiu quando saiu", async () => {
  const doEdi = await montarAparelho(api, edi);
  await doEdi.entrar(edi);
  const partida = (await doEdi.verTaticas()).lugar.revisoes.get("a1");
  const tentar = () =>
    recusar(
      doEdi.porLugar
        .taticasDoLugar(emNomeDe(edi))
        .guardar(montarTatica("a1", { nome: "X" }), partida),
      "sem_permissao",
    );
  valorDe(await app.servidor.equipes.mudarPapel(equipe, edi.id, "atleta"));
  assert.equal((await tentar()).semPapel, "mudou");
  valorDe(await app.servidor.equipes.remover(equipe, edi.id));
  const recusa = await tentar();
  assert.equal(recusa.semPapel, "saiu");
  // Ao saber que saiu, o que ela fez já passou para o celular: ficar com ela não falha.
  assert.equal(await doEdi.gravacao.passarParaOCelular(recusa.rascunho), true);
  assert.deepEqual(
    (await doEdi.taticas.taticasNoAparelho.ler()).taticas.map(({ nome }) => nome),
    ["X"],
  );
});

test("o Edi entra enquanto a sessão recusada da Dani se encerra: a dele fica, e nada dela espera nem some", async () => {
  app.mudarRede("fora");
  await recusar(
    taticasDe(dani).guardar(montarTatica("a1", { nome: "Da Dani" }), null),
    "sem_internet",
  );
  const antes = app.memoria.chaves();
  const caiu = await app.lugar.encerrarSemPerder(async () => {
    assert.ok(app.memoria.chaves().includes(QUEM_CAIU), "já anotou de quem é");
    await app.memoria.setItem(SESSAO, JSON.stringify({ user: { id: edi.id } }));
    return true;
  });
  assert.equal(caiu, false);
  assert.deepEqual(app.memoria.chaves(), antes);
  assert.equal(JSON.parse(await app.memoria.getItem(SESSAO)).user.id, edi.id);
  assert.deepEqual(await rascunhosDe(dani), ["a1"]);
});

test("com o celular cheio, quem entra não vê as equipes de quem saiu, e o desenho dela não some", async () => {
  await valorDe(await app.servidor.equipes.criar("Só da Dani"));
  await app.entrar(dani);
  app.mudarRede("fora");
  await recusar(
    taticasDe(dani).guardar(montarTatica("a1", { nome: "Da Dani" }), null),
    "sem_internet",
  );
  app.mudarRede("boa");
  app.memoria.lotar(() => true);
  await app.entrar(edi);
  assert.equal((await app.verTaticas()).lugar, null);
  assert.deepEqual(await rascunhosDe(dani), ["a1"]);
  app.memoria.lotar(() => false);
  await app.entrar(edi);
  const { lugar, taticas } = await app.verTaticas();
  assert.deepEqual(
    [lugar.pessoaId, lugar.equipes.map(({ nome }) => nome), lugar.rascunhos],
    [edi.id, ["Azul"], []],
  );
  assert.equal(taticas[0].nome, "Tática a1");
  assert.deepEqual(
    (await app.taticas.taticasNoAparelho.ler()).taticas.map(({ nome }) => nome),
    ["Da Dani"],
  );
});

test("sair da conta apaga só o “Já estudei” de que a pessoa foi avisada", async () => {
  const [doEdi, daDani] = [`${ESTUDOS}${equipe}:${edi.id}:a1`, `${ESTUDOS}${equipe}:${dani.id}:a1`];
  await app.memoria.setItem(doEdi, "sim");
  await app.memoria.setItem(daDani, "sim");
  const chaves = await app.estudos.acharEstudosPendentes(dani.id);
  assert.deepEqual(chaves, [daDani]);
  await app.daConta.apagarDaConta(chaves);
  assert.deepEqual(
    app.memoria.chaves().filter((chave) => chave.startsWith("prancheta:equipe:")),
    [doEdi],
  );
});

test("conta que não para de trocar não prende o app: a leitura desiste e a cópia continua", async () => {
  let trocas = 0;
  app.entrarNoMeio((pedido) => {
    if (pedido === "ler_taticas") return app.trocarSessao(trocas++ % 2 === 0 ? edi : dani);
  });
  assert.equal(await app.atualizacao.atualizarDeNovo(equipe), "defeito");
  assert.equal(trocas, 4);
  assert.deepEqual(
    (await app.verTaticas()).taticas.map(({ id }) => id),
    ["a1"],
  );
});

test("quem entra não ouve que saiu de uma equipe que era de outra pessoa, e nada dela fica", async () => {
  const soDaDani = valorDe(await app.servidor.equipes.criar("Só da Dani"));
  await app.entrar(dani);
  await app.lugar.mudarDeLugar(soDaDani);
  await app.verTaticas();
  await app.entrar(edi);
  const { saida, lugar } = await app.verTaticas();
  assert.equal(saida, null);
  assert.deepEqual(
    lugar.equipes.map(({ nome }) => nome),
    ["Azul"],
  );
  assert.ok(!(await app.memoria.getAllKeys()).some((chave) => chave.includes(soDaDani)));
});

test("ver o que é só dela não perde a volta: ao entrar, ela está onde ficou o que falta enviar", async () => {
  app.mudarRede("fora");
  const mudada = montarTatica("a1", { nome: "No ônibus" });
  await recusar(taticasDe(dani).guardar(mudada, revisoes.a1), "sem_internet");
  app.mudarRede("boa");
  api.encerrarSessao(dani.chave);
  const { saida } = await app.verTaticas();
  assert.equal(saida.motivo, "entre de novo");
  await app.lugar.dispensarSaida(saida);
  assert.equal((await app.verTaticas()).saida, null);
  assert.deepEqual(await rascunhosDe(dani), ["a1"]);
  api.abrirSessao(dani);
  await app.entrar(dani);
  const { lugar } = await app.verTaticas();
  assert.deepEqual([lugar.equipe?.nome, lugar.rascunhos.length], ["Azul", 1]);
});

test("a cópia é de quem a leu: a que a aba da Dani guarda depois não aparece para o Edi", async () => {
  await taticasDe(dani).marcar("estudo", "a1", true);
  await app.verTaticas();
  const daDani = await app.copia.lerCopia(emNomeDe(dani));
  assert.equal(daDani.estudos.length, 1);
  await trocarDeConta();
  const vistas = (await app.verTaticas()).taticas.map(({ nome }) => nome);
  const taticas = daDani.taticas.map((linha) => ({
    ...linha,
    revisao: "de-antes",
    documento: montarTatica("a1", { nome: "Leitura da Dani" }),
  }));
  await app.copia.guardarCopia(emNomeDe(dani), { ...daDani, taticas });
  app.mudarRede("fora");
  assert.deepEqual(
    (await app.verTaticas()).taticas.map(({ nome }) => nome),
    vistas,
  );
  // Nem no aparelho cheio, em que ela fica na memória.
  app.memoria.lotar(() => true);
  await app.copia.guardarCopia(emNomeDe(dani), { ...daDani, taticas, treinos: [] });
  assert.deepEqual(
    (await app.verTaticas()).taticas.map(({ nome }) => nome),
    vistas,
  );
  // E sair da equipe leva as duas.
  app.memoria.lotar(() => false);
  await app.copia.apagarCopia(equipe);
  assert.equal(await app.copia.lerCopia(emNomeDe(dani)), null);
  assert.equal(await app.copia.lerCopia(emNomeDe(edi)), null);
});

test("o Edi entra enquanto a Dani resolve o conflito: ela ouve isso, e não que apagaram a tática", async () => {
  const doEdi = await montarAparelho(api, edi);
  await doEdi.entrar(edi);
  await doEdi.verTaticas();
  await doEdi.porLugar
    .taticasDoLugar(emNomeDe(edi))
    .guardar(montarTatica("a1", { nome: "Do Edi" }), revisoes.a1);
  const trocarAoLer = () =>
    app.entrarNoMeio((pedido) => pedido === "ler_taticas" && app.trocarSessao(edi));
  const minha = montarTatica("a1", { nome: "Da Dani" });
  await recusar(taticasDe(dani).guardar(minha, revisoes.a1), "mudou_no_servidor");
  const alvo = { ...emNomeDe(dani), tipo: "tatica", id: "a1" };
  trocarAoLer();
  const recusa = await recusar(app.gravacao.enviarRascunho(alvo), "outra_conta");
  assert.equal(recusa.rascunho.nome, "Da Dani");
  assert.equal((await noBanco("tatica"))[0].documento?.nome ?? "Do Edi", "Do Edi");
});

test("o Edi entra depois de a Dani escolher a dela: também ouve isso, e a do Edi não muda", async () => {
  const doEdi = await montarAparelho(api, edi);
  await doEdi.entrar(edi);
  await doEdi.verTaticas();
  await doEdi.porLugar
    .taticasDoLugar(emNomeDe(edi))
    .guardar(montarTatica("a1", { nome: "Do Edi" }), revisoes.a1);
  const minha = montarTatica("a1", { nome: "Da Dani" });
  await recusar(taticasDe(dani).guardar(minha, revisoes.a1), "mudou_no_servidor");
  const antes = await noBanco("tatica");
  app.entrarNoMeio((pedido) => pedido === "ler_taticas" && app.trocarSessao(edi));
  const recusa = await recusar(
    app.gravacao.trocarPelaMinha({ ...emNomeDe(dani), tipo: "tatica", id: "a1" }),
    "outra_conta",
  );
  assert.equal(recusa.rascunho.nome, "Da Dani");
  assert.deepEqual(await noBanco("tatica"), antes);
  assert.deepEqual(
    (await app.taticas.taticasNoAparelho.ler()).taticas.map(({ nome }) => nome),
    ["Da Dani"],
  );
});
