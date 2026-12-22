import { cancelarTreino, criarTreino, type Treino } from "./treino";
import { acharUso } from "./uso";

const vazio = criarTreino({ id: "t1", dia: "2026-12-22" });
const ref = (id: string) => ({ id, nome: id });
const com: Treino = {
  ...vazio,
  id: "t2",
  roteiro: [
    { id: "i1", tipo: "atividade", minutos: 10, nome: "minha" },
    { id: "i2", tipo: "tatica", minutos: 10, tatica: ref("minha"), variante: ref("v1") },
  ],
};

it("acha a tática em qualquer treino, inclusive no cancelado", () => {
  expect(acharUso("minha", { lidos: [vazio, com], semAbrir: 0 })).toBe("em treino");
  expect(acharUso("minha", { lidos: [cancelarTreino(com)], semAbrir: 0 })).toBe("em treino");
});

it("não confunde com atividade nem variante de mesmo nome", () => {
  const atividade = { ...com, roteiro: com.roteiro.slice(0, 1) };
  expect(acharUso("minha", { lidos: [vazio, atividade], semAbrir: 0 })).toBe("nenhum");
  expect(acharUso("v1", { lidos: [com], semAbrir: 0 })).toBe("nenhum");
});

it("com treino que não abriu, só sabe quando já achou em outro", () => {
  expect(acharUso("outra", { lidos: [com], semAbrir: 1 })).toBe("sem saber");
  expect(acharUso("minha", { lidos: [com], semAbrir: 1 })).toBe("em treino");
});
