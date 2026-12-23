// O que o aparelho tem hoje sobe e volta igual. Quem gera cada caso são as funções do app.
import assert from "node:assert/strict";
import { prepararBanco } from "./apoio/banco.mjs";
import {
  gravarTatica,
  gravarTreino,
  lerTaticas,
  lerTreinos,
  novaTatica,
  novoId,
  novoTreino,
} from "./apoio/conteudo.mjs";
import {
  COMPLETA,
  FORMACOES_DA_PARTE,
  PARTES,
  abrirPasso,
  adotarRecebida,
  arrematar,
  arrematarTreino,
  cancelarTreino,
  colocarAtividade,
  colocarTaticas,
  copiarTatica,
  copiarTreino,
  criarTatica,
  criarTreino,
  criarVariante,
  curvar,
  lerTatica,
  lerTreino,
  limparTatica,
  moverItem,
  moverPeca,
  passarBola,
  reativarTreino,
  sortearTatica,
  trocarDesenho,
  trocarMinutos,
} from "./apoio/dominio.mjs";

const { testar } = prepararBanco();

/**
 * Como o aparelho guarda: em texto. O meio emoji, que sobra quando um campo corta no limite, não existe
 * em UTF-8 e nenhum Postgres o guarda: quem subir a tática o troca antes, como aqui.
 */
const noAparelho = (documento) =>
  JSON.parse(JSON.stringify(documento), (_, valor) =>
    typeof valor === "string" ? valor.toWellFormed() : valor,
  );

async function subirTatica(c, tatica) {
  const antes = lerTatica(noAparelho(limparTatica(tatica)));
  await gravarTatica(c.editor, c.azul, antes);
  const [{ tatica: volta }] = (await lerTaticas(c.atleta, c.azul)).filter(
    (lida) => lida.tatica.id === tatica.id,
  );
  assert.deepEqual(lerTatica(volta), antes);
  // O assert não olha a ordem das chaves, e a tela olha: é por ela que uma peça cobre a outra.
  assert.equal(
    JSON.stringify(volta.variantes.map(({ desenho }) => desenho)),
    JSON.stringify(antes.variantes.map(({ desenho }) => desenho)),
  );
}

async function subirTreino(c, treino) {
  const antes = lerTreino(noAparelho(arrematarTreino(treino)));
  await gravarTreino(c.editor, c.azul, antes);
  const volta = (await lerTreinos(c.atleta, c.azul)).find((lido) => lido.treino.id === treino.id);
  assert.deepEqual(lerTreino(volta.treino), antes);
}

/** O que a pessoa faz no editor: corridas, curva, passe, chute e um passo sem ninguém andar. */
function desenharJogada(tatica) {
  let desenho = tatica.variantes[0].desenho;
  const [quem] = Object.keys(desenho.inicio.pecas);
  desenho = moverPeca(desenho, 0, quem, [7.77, 25.3]);
  for (const numero of [1, 2, 3]) {
    desenho = abrirPasso(desenho);
    desenho = moverPeca(desenho, numero, quem, [3.33 * numero, 21 + numero]);
    desenho = curvar(desenho, numero, quem, [12.5, 30.25]);
  }
  desenho = passarBola(desenho, 2, quem);
  desenho = passarBola(desenho, 3, [10.07, -0.4]);
  return trocarDesenho(tatica, tatica.variantes[0].id, desenho);
}

for (const parte of PARTES) {
  testar(`tática de ${parte}: toda formação, com jogada, variantes e capa`, async (c) => {
    for (const formacao of FORMACOES_DA_PARTE[parte]) {
      const nova = criarTatica({ id: novoId(), nome: "Nova", tipo: "Marcação", parte, formacao });
      await subirTatica(c, nova);
      let tatica = desenharJogada({ ...nova, id: novoId(), texto: "Todos voltam.\nSem falta!" });
      const { id } = tatica.variantes[0];
      const variante = { de: id, passo: 2, nome: "Bola nas costas", quandoUsar: "Linha alta.\n" };
      ({ tatica } = criarVariante(tatica, variante));
      ({ tatica } = criarVariante(tatica, { ...variante, passo: 0, quandoUsar: "" }));
      await subirTatica(c, arrematar(tatica));
    }
  });
}

testar("tática com tudo: curva, bloqueio, goleiro, tipo criado, sistema e orientação", (c) =>
  subirTatica(c, COMPLETA),
);

testar("a que veio por link guarda a origem, e a cópia dela também", async (c) => {
  const recebida = adotarRecebida(COMPLETA, novoId(), true);
  assert.equal(recebida.origem, COMPLETA.id);
  await subirTatica(c, recebida);
  await subirTatica(c, copiarTatica(recebida, { id: novoId(), nome: "" }));
});

testar("campo vazio volta vazio, e o que não existe não aparece", async (c) => {
  await subirTatica(c, novaTatica({ sistema: "", texto: "" }));
  const semNada = novaTatica();
  delete semNada.sistema;
  await subirTatica(c, semNada);
});

testar("60 táticas sorteadas, em qualquer lugar da quadra", async (c) => {
  for (let semente = 0; semente < 60; semente++) await subirTatica(c, sortearTatica(semente));
});

testar("a maior tática que o app deixa fazer", (c) =>
  subirTatica(c, sortearTatica(7, { variantes: 20, passos: 30, cheia: true })),
);

testar("treino novo, com táticas e atividade, em qualquer ordem", async (c) => {
  const doExemplo = { id: "escanteio-com-bloqueio", nome: "Escanteio com bloqueio" };
  let roteiro = colocarTaticas(
    [],
    [COMPLETA, { ...doExemplo, variantes: [{ id: "segundo-pau", nome: "Segundo pau" }] }].map(
      (tatica) => ({ tatica, variante: tatica.variantes.at(-1) }),
    ),
  );
  roteiro = colocarAtividade(roteiro, { nome: "Rachão 5x5", minutos: 5 });
  roteiro = trocarMinutos(moverItem(roteiro, "item-3", 0), "item-1", 180);
  const treino = { ...novoTreino(), roteiro, objetivo: "Sair sem chutão.\nTodos falam." };
  await subirTreino(c, treino);
  assert.deepEqual(
    (await lerTreinos(c.atleta, c.azul))[0].treino.roteiro.map(({ id }) => id),
    ["item-3", "item-1", "item-2"],
  );
});

testar("treino que passa da meia-noite e que foi cancelado", async (c) => {
  const vazio = { ...criarTreino({ id: novoId(), dia: "2028-02-29" }), foco: "Físico", local: "X" };
  await subirTreino(c, vazio);
  const tarde = { ...copiarTreino(vazio, { id: novoId(), dia: "2026-12-31" }), comeca: "23:15" };
  await subirTreino(c, cancelarTreino({ ...tarde, termina: "00:30" }));
  await subirTreino(c, { ...tarde, id: novoId(), termina: "00:00" });
});

testar("cancelar e reativar um treino que já subiu", async (c) => {
  const treino = arrematarTreino(novoTreino());
  const ler = async () => (await lerTreinos(c.atleta, c.azul))[0].treino;
  const primeira = await gravarTreino(c.editor, c.azul, treino);
  const segunda = await gravarTreino(c.dono, c.azul, cancelarTreino(treino), primeira);
  assert.equal((await ler()).cancelado, true);
  await gravarTreino(c.editor, c.azul, reativarTreino(cancelarTreino(treino)), segunda);
  assert.deepEqual(await ler(), noAparelho(treino));
});

testar("meio emoji é recusado, e não trocado em silêncio", async (c) => {
  const cortado = "Gol 🧤".slice(0, 5);
  await assert.rejects(gravarTatica(c.editor, c.azul, novaTatica({ nome: cortado })));
  const { variantes, ...resto } = COMPLETA;
  const [principal] = structuredClone(variantes);
  principal.desenho.passos[0].texto = cortado;
  await assert.rejects(gravarTatica(c.editor, c.azul, { ...resto, variantes: [principal] }));
  assert.deepEqual(await lerTaticas(c.editor, c.azul), []);
});

testar("a lista vem da mais nova para a mais antiga", async (c) => {
  const taticas = [novaTatica(), novaTatica(), novaTatica()];
  for (const tatica of [taticas[1], taticas[2], taticas[0]]) {
    await gravarTatica(c.editor, c.azul, tatica);
  }
  assert.deepEqual(
    (await lerTaticas(c.atleta, c.azul)).map(({ tatica }) => tatica.id),
    taticas.map(({ id }) => id).reverse(),
  );
});
