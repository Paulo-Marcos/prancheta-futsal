// A tela pergunta a papeis.ts; quem nega é o banco. Se os dois discordarem, a tela oferece
// um botão que falha ou esconde um que funcionaria.
import assert from "node:assert/strict";
import { PAPEIS, pode } from "../../src/dominio/equipe/papeis.ts";
import { prepararBanco } from "./apoio/banco.mjs";
import { novaTatica, pedidoDeTatica, porTatica } from "./apoio/conteudo.mjs";

const { testar } = prepararBanco();

const ESTUDAR =
  "insert into prancheta.estudo (equipe_id, tatica_id, pessoa_id) values ($1, $2, $3)";
const CONVIDAR = "select prancheta.criar_convite($1, $2, now() + interval '1 day')";

const PEDIDO_DE = {
  verEquipe: (c) => ["select * from prancheta.equipe where id = $1", [c.azul.id]],
  marcarEstudo: async (c, pessoa) => [ESTUDAR, [c.azul.id, await porTatica(c.azul), pessoa.id]],
  verQuemEstudou: async (c) => {
    const tatica = await porTatica(c.azul);
    await c.colega.pedir(ESTUDAR, [c.azul.id, tatica, c.colega.id]);
    return ["select * from prancheta.estudo where tatica_id = $1", [tatica]];
  },
  editarConteudo: (c) => pedidoDeTatica(c.azul, novaTatica()),
  definirPosicao: (c) => [
    "update prancheta.membro set posicao = 'P' where equipe_id = $1 and pessoa_id = $2",
    [c.azul.id, c.colega.id],
  ],
  convidarAtleta: (c) => [CONVIDAR, [c.azul.id, "atleta"]],
  convidarEditor: (c) => [CONVIDAR, [c.azul.id, "editor"]],
  gerirMembros: (c) => [
    "delete from prancheta.membro where equipe_id = $1 and pessoa_id = $2",
    [c.azul.id, c.colega.id],
  ],
  excluirEquipe: (c) => ["delete from prancheta.equipe where id = $1", [c.azul.id]],
};

for (const [acao, montar] of Object.entries(PEDIDO_DE)) {
  testar(`tela e banco concordam em ${acao}`, async (c) => {
    for (const papel of PAPEIS) {
      await c.admin("savepoint papel");
      const pedido = await montar(c, c[papel]);
      const passou = await c[papel].pedir(...pedido).then(
        ({ afetadas }) => afetadas > 0,
        () => false,
      );
      assert.equal(passou, pode(papel, acao), papel);
      await c.admin("rollback to papel");
    }
  });
}
