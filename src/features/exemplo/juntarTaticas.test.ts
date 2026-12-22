import { criarTatica } from "@/dominio/tatica/criar";
import { juntarTaticas } from "./juntarTaticas";
import { TATICAS_DE_EXEMPLO } from "./taticas";

const minha = criarTatica({ id: "minha", nome: "Minha", tipo: "Rotação", formacao: "3-1" });

it("não responde enquanto lê: ninguém pode dizer ainda que uma tática sumiu", () => {
  expect(juntarTaticas("lendo")).toBeNull();
});

it("junta as da pessoa e as de exemplo, e fica com as de exemplo se a leitura falha", () => {
  expect(juntarTaticas({ taticas: [minha] })).toEqual([minha, ...TATICAS_DE_EXEMPLO]);
  expect(juntarTaticas("falhou")).toEqual(TATICAS_DE_EXEMPLO);
});
