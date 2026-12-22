import {
  acoesSobre,
  enumerar,
  impedimentoDeSair,
  ordenarMembros,
  preverExclusao,
  primeiroNome,
  type Equipe,
  type Membro,
} from "./equipe";
import { nomearPosicao, POSICOES_NA_EQUIPE } from "./posicao";
import type { Papel } from "./papeis";

const membro = (nome: string, papel: Papel): Membro => ({
  pessoaId: nome,
  nome,
  papel,
  posicao: null,
});
const equipe = (nome: string, meuPapel: Papel, quantos: number): Equipe => ({
  id: nome,
  nome,
  meuPapel,
  membros: Array.from({ length: quantos }, (_, i) => membro(`p${i}`, i ? "atleta" : "dono")),
});

it("lista o Técnico primeiro, depois editores e atletas, cada um por nome", () => {
  const fora = [
    membro("Zeca", "atleta"),
    membro("Ágata", "atleta"),
    membro("Bia", "editor"),
    membro("Yuri", "dono"),
  ];
  expect(ordenarMembros(fora).map(({ nome }) => nome)).toEqual(["Yuri", "Bia", "Ágata", "Zeca"]);
});

it.each([
  ["dono", false, ["definirPosicao", "mudarPapel", "passarPosse", "remover"]],
  ["dono", true, ["definirPosicao"]],
  ["editor", false, ["definirPosicao"]],
  ["editor", true, ["definirPosicao"]],
  ["atleta", false, []],
  ["atleta", true, []],
] as const)("%s, sobre si mesmo %s: %j", (papel, ehVoce, acoes) => {
  expect(acoesSobre(papel, ehVoce)).toEqual(acoes);
});

it("só quem é Técnico tem impedimento para sair, e o motivo depende de haver mais gente", () => {
  expect(impedimentoDeSair(equipe("A", "dono", 2))).toBe("passe a posse");
  expect(impedimentoDeSair(equipe("A", "dono", 1))).toBe("sozinho");
  expect(impedimentoDeSair(equipe("A", "editor", 2))).toBeNull();
  expect(impedimentoDeSair(equipe("A", "atleta", 2))).toBeNull();
});

it("diz quais equipes seguram a exclusão da conta e quais vão junto", () => {
  const equipes = [equipe("A", "dono", 3), equipe("B", "dono", 1), equipe("C", "editor", 4)];
  const { seguram, vaoJunto } = preverExclusao(equipes);
  expect(seguram.map(({ nome }) => nome)).toEqual(["A"]);
  expect(vaoJunto.map(({ nome }) => nome)).toEqual(["B"]);
});

it("fala com a pessoa pelo primeiro nome, e enumera como se fala", () => {
  expect(primeiroNome("  Dani  Prado")).toBe("Dani");
  expect(primeiroNome("")).toBe("");
  expect(enumerar(["A"])).toBe("A");
  expect(enumerar(["A", "B"])).toBe("A e B");
  expect(enumerar(["A", "B", "C"])).toBe("A, B e C");
});

it("na equipe há goleiro, além das posições da quadra", () => {
  expect(POSICOES_NA_EQUIPE.map(nomearPosicao)).toEqual([
    "Fixo",
    "Ala direita",
    "Ala esquerda",
    "Pivô",
    "Goleiro",
  ]);
});
