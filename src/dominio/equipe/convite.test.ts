import {
  acharConviteNoCaminho,
  calcularVencimento,
  escreverLinkDoConvite,
  lerCodigoDoConvite,
  VALIDADES,
} from "./convite";

const CODIGO = "0123456789abcdef".repeat(4);

it("lê só o código inteiro: cortado, com sobra ou em outra letra não serve", () => {
  expect(lerCodigoDoConvite(CODIGO)).toBe(CODIGO);
  for (const ruim of ["", CODIGO.slice(1), `${CODIGO}0`, CODIGO.toUpperCase(), `${CODIGO}\n`]) {
    expect(lerCodigoDoConvite(ruim)).toBeNull();
  }
});

it("o link leva o código depois de #, que não vai para o site", () => {
  expect(escreverLinkDoConvite(CODIGO)).toBe(`/convite#${CODIGO}`);
});

it("acha o convite em que o # virou %23, e só no endereço do convite", () => {
  expect(acharConviteNoCaminho(`/convite%23${CODIGO}`)).toBe(CODIGO);
  expect(acharConviteNoCaminho(`/convite#${CODIGO}`)).toBe(CODIGO);
  expect(acharConviteNoCaminho(`/recebida%23${CODIGO}`)).toBeNull();
  expect(acharConviteNoCaminho("/convite%23abc")).toBeNull();
  expect(acharConviteNoCaminho("/convite%")).toBeNull();
});

it("vence pouco antes do prazo cheio, para o banco aceitar os 30 dias com o relógio adiantado", () => {
  const agora = Date.parse("2026-12-22T12:00:00Z");
  expect(VALIDADES.map((dias) => calcularVencimento(agora, dias))).toEqual([
    "2026-12-23T11:55:00.000Z",
    "2026-12-29T11:55:00.000Z",
    "2027-01-21T11:55:00.000Z",
  ]);
});
