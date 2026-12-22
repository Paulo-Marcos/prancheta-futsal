// Dois pedidos ao mesmo tempo, em conexões de verdade. Cada teste para o primeiro no meio, confere que
// o segundo ficou esperando e só então deixa o primeiro terminar: a ordem não depende da sorte.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { exigirErro } from "./apoio/banco.mjs";
import { novaTatica, novoTreino } from "./apoio/conteudo.mjs";
import { acharPostgres, subirPostgres } from "./apoio/postgres.mjs";

const programas = acharPostgres();
// No CI ele tem de estar lá: pular sem ninguém ver seria perder a prova.
const skip = !programas && !process.env.CI && "não há Postgres instalado nesta máquina";

let banco;
let a;
let b;
before(async () => {
  if (skip) return;
  assert.ok(programas, "o CI precisa de um Postgres instalado");
  banco = await subirPostgres(programas);
  a = banco.conectar();
  b = banco.conectar();
});
after(() => banco?.descer());

const texto = (valor) => `'${String(valor).replaceAll("'", "''")}'`;
const json = (valor) => `${texto(JSON.stringify(valor))}::json`;

const cadastrar = () => banco.admin.rodar("insert into auth.users default values returning id");

/** Um pedido inteiro, sem ninguém no caminho. */
async function pedir(pessoa, sql) {
  await a.comecar(pessoa);
  try {
    return await a.rodar(sql);
  } finally {
    await a.confirmar();
  }
}

/** `total` pessoas, contando dono, editor e atleta. */
async function montarEquipe(total = 3) {
  const dono = await cadastrar();
  const id = await pedir(dono, "select prancheta.criar_equipe('Azul')");
  const pessoas = [];
  for (let i = 1; i < total; i++) pessoas.push(await cadastrar());
  const linhas = pessoas.map((p, i) => `('${id}', '${p}', '${i === 0 ? "editor" : "atleta"}')`);
  if (linhas.length > 0) {
    await banco.admin.rodar(
      `insert into prancheta.membro (equipe_id, pessoa_id, papel) values ${linhas.join()}`,
    );
  }
  return { id, dono, editor: pessoas[0], atleta: pessoas[1] };
}

const CONVIDAR = ({ id }, papel = "atleta") =>
  `select token from prancheta.criar_convite('${id}', '${papel}', now() + interval '1 day')`;
const ACEITAR = (token) => `select prancheta.aceitar_convite('${token}')`;
const TRANSFERIR = ({ id }, para) => `select prancheta.transferir_posse('${id}', '${para}')`;
const REMOVER = ({ id }, pessoa) =>
  `delete from prancheta.membro where equipe_id = '${id}' and pessoa_id = '${pessoa}'`;
const GRAVAR = (tipo, { id }, documento, revisao) =>
  `select prancheta.gravar_${tipo}('${id}', ${json(documento)}, ${revisao ? `'${revisao}'` : "null"})`;
const APAGAR = ({ id }, tatica, revisao) =>
  `select prancheta.apagar_tatica('${id}', '${tatica.id}', '${revisao}')`;

const contar = (tabela, { id }, filtro = "true") =>
  banco.admin.rodar(
    `select count(*) from prancheta.${tabela} where equipe_id = '${id}' and ${filtro}`,
  );

/**
 * O primeiro faz o que tem a fazer e para; o segundo pede e fica preso nele; o primeiro termina.
 * Devolve a promessa do segundo, já confirmada.
 */
async function cruzar([quemA, sqlA], [quemB, sqlB]) {
  await a.comecar(quemA);
  const respostaDeA = await a.rodar(sqlA);
  await b.comecar(quemB);
  const segundo = b.rodar(sqlB);
  segundo.catch(() => {});
  await banco.esperarTrava(b);
  await a.confirmar();
  const [resultado] = await Promise.allSettled([segundo]);
  await b.confirmar();
  return { respostaDeA, segundo, resultado };
}

const testar = (nome, corpo) => test(nome, { skip, timeout: 30_000 }, corpo);

testar("dois links, uma vaga: só o primeiro entra", async () => {
  const equipe = await montarEquipe(49);
  const [linkA, linkB] = [
    await pedir(equipe.dono, CONVIDAR(equipe)),
    await pedir(equipe.dono, CONVIDAR(equipe, "editor")),
  ];
  const { segundo } = await cruzar(
    [await cadastrar(), ACEITAR(linkA)],
    [await cadastrar(), ACEITAR(linkB)],
  );
  await exigirErro(segundo, "equipe_cheia");
  assert.equal(await contar("membro", equipe), "50");
});

testar("a mesma pessoa por dois links ao mesmo tempo entra uma vez só, sem erro", async () => {
  const equipe = await montarEquipe();
  const pessoa = await cadastrar();
  const links = [
    await pedir(equipe.dono, CONVIDAR(equipe)),
    await pedir(equipe.dono, CONVIDAR(equipe, "editor")),
  ];
  const { segundo } = await cruzar([pessoa, ACEITAR(links[0])], [pessoa, ACEITAR(links[1])]);
  assert.equal(await segundo, equipe.id);
  assert.equal(await contar("membro", equipe, `pessoa_id = '${pessoa}'`), "1");
  assert.equal(await contar("membro", equipe, "papel = 'editor'"), "1");
});

testar("removido enquanto o link dele esperava a vez não volta por ele", async () => {
  const equipe = await montarEquipe();
  const link = await pedir(equipe.dono, CONVIDAR(equipe));
  // O dono grava e segura a fila da equipe; o atleta reabre o link e espera nela.
  await a.comecar(equipe.dono);
  await a.rodar(GRAVAR("tatica", equipe, novaTatica()));
  await b.comecar(equipe.atleta);
  const volta = b.rodar(ACEITAR(link));
  volta.catch(() => {});
  await banco.esperarTrava(b);
  await a.rodar(REMOVER(equipe, equipe.atleta));
  await a.confirmar();
  await exigirErro(volta, "convite_revogado");
  await b.confirmar();
});

testar("revogação em curso é esperada: depois dela ninguém entra", async () => {
  const equipe = await montarEquipe();
  const link = await pedir(equipe.dono, CONVIDAR(equipe));
  const { segundo } = await cruzar(
    [
      equipe.dono,
      `update prancheta.convite set revogado_em = now() where equipe_id = '${equipe.id}'`,
    ],
    [await cadastrar(), ACEITAR(link)],
  );
  await exigirErro(segundo, "convite_revogado");
});

// É o "for share" de criar_convite: sem ele, este é o teste que falha.
testar("quem está perdendo a posse não deixa para trás um link de editor", async () => {
  const equipe = await montarEquipe();
  const { segundo } = await cruzar(
    [equipe.dono, TRANSFERIR(equipe, equipe.atleta)],
    [equipe.dono, CONVIDAR(equipe, "editor")],
  );
  await exigirErro(segundo, "sem_permissao");
  assert.equal(await contar("convite", equipe, "revogado_em is null"), "0");
});

testar("o link criado antes de a posse mudar cai junto com os outros", async () => {
  const equipe = await montarEquipe();
  const { segundo } = await cruzar(
    [equipe.dono, CONVIDAR(equipe, "editor")],
    [equipe.dono, TRANSFERIR(equipe, equipe.atleta)],
  );
  await segundo;
  assert.equal(await contar("convite", equipe, "revogado_em is null"), "0");
});

testar("duas transferências ao mesmo tempo: vale a primeira", async () => {
  const equipe = await montarEquipe();
  const { segundo } = await cruzar(
    [equipe.dono, TRANSFERIR(equipe, equipe.atleta)],
    [equipe.dono, TRANSFERIR(equipe, equipe.editor)],
  );
  await exigirErro(segundo, "sem_permissao");
  assert.equal(
    await contar("membro", equipe, `papel = 'dono' and pessoa_id = '${equipe.atleta}'`),
    "1",
  );
});

// Sem travar as duas linhas antes do primeiro update, um segura a do novo dono, o outro segura o
// convite, e o Postgres derruba um deles por "deadlock detected".
testar("transferir a posse e remover quem a recebe não se travam", async () => {
  const equipe = await montarEquipe();
  await pedir(equipe.dono, CONVIDAR(equipe, "editor"));
  const c = banco.conectar();
  // A terceira conexão segura o convite, para os dois pedidos pararem no meio.
  await c.rodar(`begin; select from prancheta.convite where equipe_id = '${equipe.id}' for update`);
  await a.comecar(equipe.dono);
  await b.comecar(equipe.dono);
  const transferir = a.rodar(TRANSFERIR(equipe, equipe.atleta));
  transferir.catch(() => {});
  await banco.esperarTrava(a);
  const remover = b.rodar(REMOVER(equipe, equipe.atleta));
  remover.catch(() => {});
  await banco.esperarTrava(b);
  await c.confirmar();
  await transferir;
  await a.confirmar();
  await exigirErro(remover, "transfira_a_posse");
  await b.confirmar();
  assert.equal(await contar("membro", equipe, "papel = 'dono'"), "1");
});

testar("dois editando a mesma versão: o segundo é avisado", async () => {
  const equipe = await montarEquipe();
  for (const [tipo, documento] of [
    ["tatica", novaTatica()],
    ["treino", novoTreino()],
  ]) {
    const revisao = await pedir(equipe.dono, GRAVAR(tipo, equipe, documento));
    const campo = tipo === "tatica" ? "nome" : "foco";
    const mudar = (valor) => GRAVAR(tipo, equipe, { ...documento, [campo]: valor }, revisao);
    const { segundo } = await cruzar(
      [equipe.dono, mudar("Do dono")],
      [equipe.editor, mudar("Do editor")],
    );
    await exigirErro(segundo, "mudou_no_servidor");
    assert.equal(await contar(tipo, equipe, `${campo} = 'Do dono'`), "1");
  }
});

testar("a mesma tática subindo duas vezes ao mesmo tempo é uma só", async () => {
  const equipe = await montarEquipe();
  const criar = [equipe.editor, GRAVAR("tatica", equipe, novaTatica())];
  const { respostaDeA, segundo } = await cruzar(criar, criar);
  assert.equal(await segundo, respostaDeA);
  assert.equal(await contar("tatica", equipe), "1");
});

testar("pôr no treino e apagar ao mesmo tempo: a tática fica", async () => {
  const equipe = await montarEquipe();
  const tatica = novaTatica();
  const revisao = await pedir(equipe.dono, GRAVAR("tatica", equipe, tatica));
  const { segundo } = await cruzar(
    [equipe.editor, GRAVAR("treino", equipe, novoTreino(tatica))],
    [equipe.dono, APAGAR(equipe, tatica, revisao)],
  );
  await exigirErro(segundo, "tatica_usada_em_treino");
  assert.equal(await contar("tatica", equipe), "1");
});

testar("transferir a posse a quem está excluindo a conta: um dos dois é avisado", async () => {
  const EXCLUIR = "select prancheta.excluir_conta()";
  const primeira = await montarEquipe();
  const saiu = await cruzar(
    [primeira.atleta, EXCLUIR],
    [primeira.dono, TRANSFERIR(primeira, primeira.atleta)],
  );
  await exigirErro(saiu.segundo, "pessoa_fora_da_equipe");

  const segunda = await montarEquipe();
  const recebeu = await cruzar(
    [segunda.dono, TRANSFERIR(segunda, segunda.atleta)],
    [segunda.atleta, EXCLUIR],
  );
  await exigirErro(recebeu.segundo, "transfira_a_posse");
});

testar("excluir a conta no meio de uma transferência não acaba em impasse", async () => {
  const equipe = await montarEquipe();
  const outra = await montarEquipe();
  await banco.admin.rodar(
    `insert into prancheta.membro (equipe_id, pessoa_id, papel)
     values ('${outra.id}', '${equipe.atleta}', 'atleta')`,
  );
  // Segura a exclusão no meio: já saiu da primeira equipe, espera para sair da segunda.
  const terceira = banco.conectar();
  await terceira.rodar(`begin; select from prancheta.membro
    where equipe_id = '${outra.id}' and pessoa_id = '${equipe.atleta}' for update`);
  await b.comecar(equipe.atleta);
  const exclusao = b.rodar("select prancheta.excluir_conta()");
  exclusao.catch(() => {});
  await banco.esperarTrava(b);
  await a.comecar(equipe.dono);
  const transferencia = a.rodar(TRANSFERIR(equipe, equipe.atleta));
  transferencia.catch(() => {});
  await banco.esperarTrava(a);

  await terceira.rodar("commit");
  await exclusao;
  await b.confirmar();
  await exigirErro(transferencia, "pessoa_fora_da_equipe");
  await a.confirmar();
});

testar("a 10ª equipe, criando e recebendo ao mesmo tempo, é uma só", async () => {
  const equipe = await montarEquipe();
  const CRIAR = "select prancheta.criar_equipe('Mais uma')";
  for (let i = 0; i < 9; i++) await pedir(equipe.atleta, CRIAR);
  const { segundo } = await cruzar(
    [equipe.atleta, CRIAR],
    [equipe.dono, TRANSFERIR(equipe, equipe.atleta)],
  );
  await exigirErro(segundo, "limite_atingido");
});

testar("o último lugar de tática, treino e vídeo é de um só", async () => {
  const equipe = await montarEquipe();
  const tatica = novaTatica();
  await pedir(equipe.dono, GRAVAR("tatica", equipe, tatica));
  const VIDEO = `insert into prancheta.video (equipe_id, tatica_id, url)
    values ('${equipe.id}', '${tatica.id}', 'https://exemplo.test/v')`;
  await banco.admin.rodar(`
    insert into prancheta.tatica (equipe_id, id, nome, tipo, capa)
      select '${equipe.id}', 'a' || i, 'X', 'X', '{"passo":0,"canto":[0,0]}'
      from generate_series(1, 498) i;
    insert into prancheta.treino (equipe_id, id, foco, dia, comeca, termina, local, cancelado)
      select '${equipe.id}', 'a' || i, 'X', '2020-01-01', '20:00', '21:00', 'X', true
      from generate_series(1, 1999) i;
    insert into prancheta.video (equipe_id, tatica_id, url)
      select '${equipe.id}', '${tatica.id}', 'https://exemplo.test/v' from generate_series(1, 19)`);
  const casos = {
    tatica: [500, () => GRAVAR("tatica", equipe, novaTatica())],
    treino: [2000, () => GRAVAR("treino", equipe, novoTreino())],
    video: [20, () => VIDEO],
  };
  for (const [tabela, [teto, criar]] of Object.entries(casos)) {
    const { segundo } = await cruzar([equipe.dono, criar()], [equipe.editor, criar()]);
    await exigirErro(segundo, "limite_atingido");
    assert.equal(await contar(tabela, equipe), String(teto), tabela);
  }
});

testar("entrar na equipe de quem está excluindo a conta: um dos dois é avisado", async () => {
  const EXCLUIR = "select prancheta.excluir_conta()";
  const primeira = await montarEquipe(1);
  const linkA = await pedir(primeira.dono, CONVIDAR(primeira));
  const saiu = await cruzar([primeira.dono, EXCLUIR], [await cadastrar(), ACEITAR(linkA)]);
  await exigirErro(saiu.segundo, "convite_invalido");

  const segunda = await montarEquipe(1);
  const linkB = await pedir(segunda.dono, CONVIDAR(segunda));
  const entrou = await cruzar([await cadastrar(), ACEITAR(linkB)], [segunda.dono, EXCLUIR]);
  await exigirErro(entrou.segundo, "transfira_a_posse");
  assert.equal(await contar("membro", segunda), "2");
});
