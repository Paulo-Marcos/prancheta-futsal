import { pode, type Acao, type Papel } from "./papeis";

// A tabela da especificação, escrita por extenso de propósito: é o contrato
// que os testes de permissão do banco também precisam cumprir.
const TABELA: [Acao, Record<Papel, boolean>][] = [
  ["verEquipe", { dono: true, editor: true, atleta: true }],
  ["marcarEstudo", { dono: true, editor: true, atleta: true }],
  ["verQuemEstudou", { dono: true, editor: true, atleta: false }],
  ["editarConteudo", { dono: true, editor: true, atleta: false }],
  ["definirPosicao", { dono: true, editor: true, atleta: false }],
  ["convidarAtleta", { dono: true, editor: true, atleta: false }],
  ["convidarEditor", { dono: true, editor: false, atleta: false }],
  ["gerirMembros", { dono: true, editor: false, atleta: false }],
  ["excluirEquipe", { dono: true, editor: false, atleta: false }],
];

it.each(TABELA)("%s segue a tabela de papéis", (acao, esperado) => {
  for (const papel of ["dono", "editor", "atleta"] as const) {
    expect(pode(papel, acao)).toBe(esperado[papel]);
  }
});
