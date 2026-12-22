import type { Equipe } from "./equipe";
import { acharAsQueSairam, acharEquipeAtiva } from "./lugar";

const montar = (id: string): Equipe => ({ id, nome: id, meuPapel: "atleta", membros: [] });
const [AZUL, VERDE] = [montar("azul"), montar("verde")];

it.each([
  ["quem nunca escolheu vê a primeira equipe", null, false, AZUL],
  ["volta para a última que abriu", "verde", false, VERDE],
  ["só neste celular vale mais que a última", "verde", true, null],
  ["a última não é mais dela: a primeira", "outra", false, AZUL],
])("%s", (_, equipeId, soNesteCelular, esperada) => {
  expect(acharEquipeAtiva([AZUL, VERDE], { equipeId, soNesteCelular })).toBe(esperada);
});

it("sem equipe, ela está só neste celular", () => {
  expect(acharEquipeAtiva([], { equipeId: "azul", soNesteCelular: false })).toBeNull();
});

it("acha as que a pessoa tinha e não tem mais", () => {
  expect(acharAsQueSairam([AZUL, VERDE], [VERDE, montar("nova")])).toEqual([AZUL]);
});
