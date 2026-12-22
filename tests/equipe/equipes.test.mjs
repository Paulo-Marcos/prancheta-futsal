// O que o app pede ao banco, pedido de verdade: a camada do app contra as migrações reais, por cada
// papel. Quem pode o quê já se prova em tests/banco; aqui se prova o que a tela recebe.
import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { PostgrestClient } from "@supabase/postgrest-js";
import { criarApi, criarFetch } from "./apoio/api.mjs";
import { criarEquipes } from "./apoio/doApp.mjs";

const PAPEIS = ["dono", "editor", "atleta", "estranho", "anonimo"];
let api;
let rodada = 0;
/** Cada papel com o app dele: `cena.editor.app.ler(...)`. */
let cena;

const abrirApp = (chave, fetch = criarFetch(api, chave)) =>
  criarEquipes(
    new PostgrestClient("https://banco.test/rest/v1", { schema: "prancheta", fetch, retry: false }),
  );
async function entrar(nome) {
  const pessoa = await api.cadastrar(nome, `p${rodada}-${nome}@exemplo.test`);
  return { ...pessoa, app: abrirApp(pessoa.chave) };
}
const valorDe = (resposta) => {
  assert.ok("valor" in resposta, `falhou: ${resposta.falha}`);
  return resposta.valor;
};
const lerAzul = async (quem) =>
  valorDe(await quem.app.ler(quem.id)).find(({ id }) => id === cena.equipe);
const papelDe = async (pessoa) =>
  (await lerAzul(cena.dono)).membros.find(({ pessoaId }) => pessoaId === pessoa.id)?.papel;

before(async () => {
  api = await criarApi();
});
after(() => api.fechar());

beforeEach(async () => {
  rodada++;
  const [dono, editor, atleta, colega, estranho] = [
    await entrar("Dani"),
    await entrar("Edi"),
    await entrar("Ale"),
    await entrar("Cris"),
    await entrar("Rafa"),
  ];
  const equipe = valorDe(await dono.app.criar("Azul"));
  valorDe(await estranho.app.criar("Verde"));
  for (const [pessoa, papel] of [
    [editor, "editor"],
    [atleta, "atleta"],
    [colega, "atleta"],
  ]) {
    const { codigo } = valorDe(await dono.app.convidar(equipe, papel, 7));
    assert.equal(valorDe(await pessoa.app.aceitarConvite(codigo)), equipe);
  }
  cena = { equipe, dono, editor, atleta, colega, estranho, anonimo: { app: abrirApp(null) } };
});

/** O mesmo pedido, por todos os papéis: quem não pode recebe a falha esperada, e nada muda. */
function testarPorPapel(nome, esperado, pedir) {
  for (const papel of PAPEIS) {
    test(`${nome}: ${papel} recebe ${esperado[papel]}`, async () => {
      const resposta = await pedir(cena[papel]);
      const veio = "valor" in resposta ? "valor" : resposta.falha;
      assert.equal(veio, esperado[papel]);
    });
  }
}

for (const papel of ["dono", "editor", "atleta"]) {
  test(`${papel} lê a equipe com o nome, o papel e a posição de cada um`, async () => {
    valorDe(await cena.dono.app.definirPosicao(cena.equipe, cena.atleta.id, "G"));
    const equipe = await lerAzul(cena[papel]);
    assert.equal(equipe.nome, "Azul");
    assert.equal(equipe.meuPapel, papel);
    const pessoas = equipe.membros.map((m) => `${m.nome} ${m.papel} ${m.posicao}`).sort();
    assert.deepEqual(pessoas, [
      "Ale atleta G",
      "Cris atleta null",
      "Dani dono null",
      "Edi editor null",
    ]);
  });
}

test("nome que vem com letra invisível, ou só com ela, não estraga a tela", async () => {
  const { app, id } = await entrar("Dani\u202e  Prado\n");
  const equipe = valorDe(await app.criar("Leões\u202e  do\tBairro"));
  const [lida] = valorDe(await app.ler(id));
  assert.equal(lida.nome, "Leões do Bairro");
  assert.equal(lida.membros[0].nome, "Dani Prado");
  const { codigo } = valorDe(await app.convidar(equipe, "atleta", 1));
  const visto = valorDe(await cena.anonimo.app.verConvite(codigo));
  assert.deepEqual([visto.convidou, visto.equipe], ["Dani", "Leões do Bairro"]);

  const invisivel = '[{"convidou":"\u202eBia","equipe":"\u200b","papel":"atleta"}]';
  const responder = abrirApp(null, async () => new Response(invisivel));
  const { convidou, equipe: nome } = valorDe(await responder.verConvite("a"));
  assert.deepEqual([convidou, nome], ["Bia", "Sem nome"]);
});

test("quem é de fora só recebe a própria equipe, e quem não entrou não recebe nenhuma", async () => {
  const doEstranho = valorDe(await cena.estranho.app.ler(cena.estranho.id));
  assert.deepEqual(
    doEstranho.map(({ nome }) => nome),
    ["Verde"],
  );
  assert.deepEqual(await cena.anonimo.app.ler("ninguém"), { falha: "entre_de_novo" });
});

testarPorPapel(
  "renomear",
  {
    dono: "valor",
    editor: "nada_mudou",
    atleta: "nada_mudou",
    estranho: "nada_mudou",
    anonimo: "entre_de_novo",
  },
  ({ app }) => app.renomear(cena.equipe, "Outro nome"),
);

testarPorPapel(
  "dar a posição",
  {
    dono: "valor",
    editor: "valor",
    atleta: "nada_mudou",
    estranho: "nada_mudou",
    anonimo: "entre_de_novo",
  },
  ({ app }) => app.definirPosicao(cena.equipe, cena.colega.id, "P"),
);

testarPorPapel(
  "mudar o papel",
  {
    dono: "valor",
    editor: "sem_permissao",
    atleta: "sem_permissao",
    estranho: "sem_permissao",
    anonimo: "entre_de_novo",
  },
  ({ app }) => app.mudarPapel(cena.equipe, cena.colega.id, "editor"),
);

testarPorPapel(
  "passar a posse",
  {
    dono: "valor",
    editor: "sem_permissao",
    atleta: "sem_permissao",
    estranho: "sem_permissao",
    anonimo: "entre_de_novo",
  },
  ({ app }) => app.passarPosse(cena.equipe, cena.colega.id),
);

testarPorPapel(
  "remover outra pessoa",
  {
    dono: "valor",
    editor: "nada_mudou",
    atleta: "nada_mudou",
    estranho: "nada_mudou",
    anonimo: "entre_de_novo",
  },
  ({ app }) => app.remover(cena.equipe, cena.colega.id),
);

testarPorPapel(
  "convidar atleta",
  {
    dono: "valor",
    editor: "valor",
    atleta: "sem_permissao",
    estranho: "sem_permissao",
    anonimo: "entre_de_novo",
  },
  ({ app }) => app.convidar(cena.equipe, "atleta", 30),
);

testarPorPapel(
  "convidar editor",
  {
    dono: "valor",
    editor: "sem_permissao",
    atleta: "sem_permissao",
    estranho: "sem_permissao",
    anonimo: "entre_de_novo",
  },
  ({ app }) => app.convidar(cena.equipe, "editor", 7),
);

test("conta o que tem na equipe sem trazer nada, e de fora não se conta", async () => {
  await api.guardarTrabalho(cena.equipe, 12, 8);
  const pedidos = [];
  const espiao = async (alvo, opcoes) => {
    const resposta = await criarFetch(api, cena.dono.chave)(alvo, opcoes);
    pedidos.push(`${opcoes.method} ${(await resposta.clone().text()).length}`);
    return resposta;
  };
  assert.deepEqual(await abrirApp(null, espiao).contarOQueTem(cena.equipe), {
    valor: { taticas: 12, treinos: 8, pessoas: 4 },
  });
  assert.deepEqual(pedidos, ["HEAD 0", "HEAD 0", "HEAD 0"]);
  assert.deepEqual(await cena.estranho.app.contarOQueTem(cena.equipe), {
    valor: { taticas: 0, treinos: 0, pessoas: 0 },
  });
  assert.deepEqual(await cena.anonimo.app.contarOQueTem(cena.equipe), { falha: "entre_de_novo" });
});

test("sem o número na resposta não há contagem: zero seria inventado", async () => {
  const semNumero = abrirApp(null, async () => new Response(null, { status: 200 }));
  assert.deepEqual(await semNumero.contarOQueTem(cena.equipe), { falha: "defeito" });
  assert.deepEqual(await semNumero.excluirSozinho(cena.equipe), { falha: "defeito" });
});

for (const papel of PAPEIS) {
  test(`excluir a equipe: ${papel}`, async () => {
    await api.guardarTrabalho(cena.equipe, 2, 1);
    const resposta = await cena[papel].app.excluir(cena.equipe);
    const sobrou = await api.admin(
      `select (select count(*) from prancheta.equipe where id = $1)::int as equipe,
              (select count(*) from prancheta.tatica where equipe_id = $1)::int as taticas,
              (select count(*) from prancheta.treino where equipe_id = $1)::int as treinos`,
      [cena.equipe],
    );
    if (papel === "dono") {
      assert.deepEqual(resposta, { valor: null });
      assert.deepEqual(sobrou, [{ equipe: 0, taticas: 0, treinos: 0 }]);
      assert.equal(await lerAzul(cena.editor), undefined);
    } else {
      const falha = papel === "anonimo" ? "entre_de_novo" : "nada_mudou";
      assert.deepEqual(resposta, { falha });
      assert.deepEqual(sobrou, [{ equipe: 1, taticas: 2, treinos: 1 }]);
    }
  });
}

test("quem achava que estava só não exclui a equipe em que já tem mais gente", async () => {
  assert.deepEqual(await cena.dono.app.excluirSozinho(cena.equipe), { falha: "nada_mudou" });
  assert.ok(await lerAzul(cena.dono));
  const [{ id: verde }] = valorDe(await cena.estranho.app.ler(cena.estranho.id));
  valorDe(await cena.estranho.app.excluirSozinho(verde));
  assert.deepEqual(await cena.estranho.app.ler(cena.estranho.id), { valor: [] });
});

test("passar a posse troca os dois papéis", async () => {
  valorDe(await cena.dono.app.passarPosse(cena.equipe, cena.colega.id));
  assert.equal((await lerAzul(cena.dono)).meuPapel, "editor");
  assert.equal((await lerAzul(cena.colega)).meuPapel, "dono");
});

test("editor e atleta saem por conta própria; quem é dono ouve que precisa passar a posse", async () => {
  for (const papel of ["editor", "atleta"]) {
    valorDe(await cena[papel].app.remover(cena.equipe, cena[papel].id));
    assert.equal(await lerAzul(cena[papel]), undefined);
  }
  assert.deepEqual(await cena.dono.app.remover(cena.equipe, cena.dono.id), {
    falha: "transfira_a_posse",
  });
});

test("mudar o papel de quem já saiu diz que a pessoa não está mais lá", async () => {
  valorDe(await cena.colega.app.remover(cena.equipe, cena.colega.id));
  assert.deepEqual(await cena.dono.app.mudarPapel(cena.equipe, cena.colega.id, "editor"), {
    falha: "pessoa_fora_da_equipe",
  });
});

test("quem não entrou vê quem chamou, a equipe e o papel", async () => {
  const { codigo } = valorDe(await cena.editor.app.convidar(cena.equipe, "atleta", 1));
  const visto = valorDe(await cena.anonimo.app.verConvite(codigo));
  assert.deepEqual(visto, { convidou: "Edi", equipe: "Azul", papel: "atleta" });
  const deEditor = valorDe(await cena.dono.app.convidar(cena.equipe, "editor", 1));
  assert.equal(valorDe(await cena.anonimo.app.verConvite(deEditor.codigo)).papel, "editor");
});

test("do nome só vem o primeiro, e de conta sem nome não vem nenhum", async () => {
  for (const [nome, esperado] of [
    ["Bia Prado", "Bia"],
    ["Sem nome", null],
  ]) {
    const { app } = await entrar(nome);
    const equipe = valorDe(await app.criar("Roxa"));
    const { codigo } = valorDe(await app.convidar(equipe, "atleta", 1));
    assert.equal(valorDe(await cena.anonimo.app.verConvite(codigo)).convidou, esperado);
  }
});

test("abrir de novo um convite não muda o papel de quem já está na equipe", async () => {
  const { codigo } = valorDe(await cena.dono.app.convidar(cena.equipe, "atleta", 7));
  valorDe(await cena.editor.app.aceitarConvite(codigo));
  assert.equal(await papelDe(cena.editor), "editor");
});

test("cancelar um link cancela só ele, mesmo com outro igual criado na mesma hora", async (t) => {
  const agora = Date.now();
  t.mock.method(Date, "now", () => agora);
  const cancelado = valorDe(await cena.dono.app.convidar(cena.equipe, "atleta", 7));
  const outro = valorDe(await cena.dono.app.convidar(cena.equipe, "atleta", 7));
  valorDe(await cena.dono.app.cancelarConvite(cancelado.id));
  assert.deepEqual(await cena.estranho.app.aceitarConvite(cancelado.codigo), {
    falha: "convite_revogado",
  });
  assert.equal(valorDe(await cena.estranho.app.aceitarConvite(outro.codigo)), cena.equipe);
});

test("cada um só cancela o link que poderia ter criado", async () => {
  const deEditor = valorDe(await cena.dono.app.convidar(cena.equipe, "editor", 7));
  const deAtleta = valorDe(await cena.dono.app.convidar(cena.equipe, "atleta", 7));
  const naoMudou = { falha: "nada_mudou" };
  assert.deepEqual(await cena.editor.app.cancelarConvite(deEditor.id), naoMudou);
  for (const quem of ["atleta", "estranho"]) {
    assert.deepEqual(await cena[quem].app.cancelarConvite(deAtleta.id), naoMudou);
  }
  valorDe(await cena.editor.app.cancelarConvite(deAtleta.id));
});

const DEIXAR_DE_CONVIDAR = {
  "vira atleta": () => cena.dono.app.mudarPapel(cena.equipe, cena.editor.id, "atleta"),
  sai: () => cena.editor.app.remover(cena.equipe, cena.editor.id),
  "exclui a conta": () => cena.editor.app.excluirConta(),
};
for (const [oQueFaz, fazer] of Object.entries(DEIXAR_DE_CONVIDAR)) {
  test(`quem criou o link ${oQueFaz}: o link dele cai, e o de atleta do dono fica`, async () => {
    const dele = valorDe(await cena.editor.app.convidar(cena.equipe, "atleta", 7));
    const doDono = valorDe(await cena.dono.app.convidar(cena.equipe, "atleta", 7));
    valorDe(await fazer());
    const revogado = { falha: "convite_revogado" };
    assert.deepEqual(await cena.anonimo.app.verConvite(dele.codigo), revogado);
    assert.deepEqual(await cena.estranho.app.aceitarConvite(dele.codigo), revogado);
    valorDe(await cena.anonimo.app.verConvite(doDono.codigo));
  });
}

test("com 10 equipes não se cria outra nem se recebe a posse de mais uma", async () => {
  for (let n = 1; n <= 10; n++) valorDe(await cena.colega.app.criar(`Equipe ${n}`));
  const noLimite = { falha: "limite_atingido" };
  assert.deepEqual(await cena.colega.app.criar("Equipe 11"), noLimite);
  assert.deepEqual(await cena.dono.app.passarPosse(cena.equipe, cena.colega.id), noLimite);
  assert.equal(await papelDe(cena.dono), "dono");
});

test("contar e cancelar todos os links alcança os que a pessoa pode cancelar", async () => {
  const { dono, editor, equipe } = cena;
  // Os três do cenário, e mais este: dois de editor e dois de atleta.
  valorDe(await dono.app.convidar(equipe, "editor", 7));
  assert.equal(valorDe(await dono.app.contarConvites(equipe, ["atleta", "editor"])), 4);
  assert.equal(valorDe(await editor.app.contarConvites(equipe, ["atleta"])), 2);
  valorDe(await editor.app.cancelarConvites(equipe));
  assert.equal(valorDe(await dono.app.contarConvites(equipe, ["atleta", "editor"])), 2);
  valorDe(await dono.app.cancelarConvites(equipe));
  assert.equal(valorDe(await dono.app.contarConvites(equipe, ["atleta", "editor"])), 0);
});

test("cada convite que não vale diz por quê", async () => {
  const { dono, estranho, equipe } = cena;
  const { codigo } = valorDe(await dono.app.convidar(equipe, "atleta", 1));
  const pedirOsDois = async (codigoPedido) => [
    await estranho.app.verConvite(codigoPedido),
    await estranho.app.aceitarConvite(codigoPedido),
  ];
  assert.deepEqual(await pedirOsDois("0".repeat(64)), Array(2).fill({ falha: "convite_invalido" }));

  await api.admin("update prancheta.convite set expira_em = now() where equipe_id = $1", [equipe]);
  assert.deepEqual(await pedirOsDois(codigo), Array(2).fill({ falha: "convite_vencido" }));
});

test("com 50 pessoas o convite diz que a equipe está cheia", async () => {
  const { codigo } = valorDe(await cena.dono.app.convidar(cena.equipe, "atleta", 7));
  await api.admin(
    `with novas as (
       insert into auth.users (email, raw_user_meta_data)
       select 'cheia' || n || '@exemplo.test', jsonb_build_object('full_name', 'Pessoa ' || n)
       from generate_series(1, 46) n returning id)
     select id from novas`,
  );
  await api.admin(
    `insert into prancheta.membro (equipe_id, pessoa_id, papel)
     select $1, id, 'atleta' from auth.users where email like 'cheia%'`,
    [cena.equipe],
  );
  assert.equal((await lerAzul(cena.dono)).membros.length, 50);
  assert.deepEqual(await cena.estranho.app.aceitarConvite(codigo), { falha: "equipe_cheia" });
});

test("excluir a conta: com gente na equipe, não; sozinha, a equipe vai junto", async () => {
  assert.deepEqual(await cena.dono.app.excluirConta(), { falha: "transfira_a_posse" });
  const [{ id: verde }] = valorDe(await cena.estranho.app.ler(cena.estranho.id));
  valorDe(await cena.estranho.app.excluirConta());
  const sobrou = async (tabela, id) =>
    (await api.admin(`select 1 from ${tabela} where id = $1`, [id])).length;
  assert.equal(await sobrou("prancheta.equipe", verde), 0);
  assert.equal(await sobrou("auth.users", cena.estranho.id), 0);
  assert.equal(await sobrou("prancheta.equipe", cena.equipe), 1);
});

test("sessão que não vale mais pede para entrar de novo, e conta excluída também", async () => {
  api.encerrarSessao(cena.atleta.chave);
  assert.deepEqual(await cena.atleta.app.ler(cena.atleta.id), { falha: "entre_de_novo" });
  valorDe(await cena.colega.app.excluirConta());
  assert.deepEqual(await cena.colega.app.criar("Depois de sair"), { falha: "entre_de_novo" });
});

test("sem rede a falha é a de internet", async () => {
  const semRede = abrirApp(null, () => Promise.reject(new TypeError("Failed to fetch")));
  assert.deepEqual(await semRede.criar("Azul"), { falha: "sem_internet" });
  assert.deepEqual(await semRede.ler("alguém"), { falha: "sem_internet" });
});

test("resposta em formato que o app não conhece é defeito, e não quebra a tela", async () => {
  const responder = (corpo, status = 200) =>
    abrirApp(null, async () => new Response(corpo, { status }));
  for (const corpo of ["{}", '[{"id":1,"nome":null}]', '"texto"', "<html>"]) {
    assert.deepEqual(await responder(corpo).ler("alguém"), { falha: "defeito" }, corpo);
  }
  assert.deepEqual(await responder("[]").verConvite("a"), { falha: "defeito" });
  const semPapel = '[{"convidou":null,"equipe":"Azul","papel":"dono"}]';
  assert.deepEqual(await responder(semPapel).verConvite("a"), { falha: "defeito" });
  for (const corpo of ["[]", '"so-o-token"', '[{"token":"a"}]']) {
    assert.deepEqual(await responder(corpo).convidar("a", "atleta", 7), { falha: "defeito" });
  }
  assert.deepEqual(await responder('{"message":"convite_novo"}', 400).criar("a"), {
    falha: "defeito",
  });
});
