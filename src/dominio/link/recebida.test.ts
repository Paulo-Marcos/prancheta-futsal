import { lerTatica } from "../tatica/lerTatica";
import type { Tatica } from "../tatica/tatica";
import { adotarRecebida, procurarRecebida } from "./recebida";
import { COMPLETA } from "./taticaDeTeste";

const outraVersao: Tatica = { ...COMPLETA, texto: "Mudei a orientação." };
const alheia: Tatica = { ...COMPLETA, id: "outra", nome: "Outra tática" };

describe("procurar entre as da pessoa", () => {
  it("não acha nada quando ela é nova", () => {
    expect(procurarRecebida(COMPLETA, [])).toBeNull();
    expect(procurarRecebida(COMPLETA, [alheia])).toBeNull();
  });

  it("reconhece a idêntica pelo que ela mostra, seja qual for o id ou a ordem dos campos", () => {
    const { variantes, ...resto } = COMPLETA;
    const minha = { variantes, ...resto, id: "minha", sistema: "3-1" };
    expect(procurarRecebida(COMPLETA, [alheia, minha])).toEqual({ id: "minha", igual: true });
  });

  it("de quem fez a tática, abre a própria", () => {
    expect(procurarRecebida(COMPLETA, [COMPLETA])).toEqual({ id: COMPLETA.id, igual: true });
    expect(procurarRecebida(COMPLETA, [outraVersao])).toEqual({ id: COMPLETA.id, igual: false });
  });

  it("depois de guardar, reconhece a mesma e a versão nova", () => {
    const guardada = adotarRecebida(COMPLETA, "minha", false);
    expect(procurarRecebida(COMPLETA, [guardada])).toEqual({ id: "minha", igual: true });
    expect(procurarRecebida(outraVersao, [guardada])).toEqual({ id: "minha", igual: false });
  });

  it("a cópia guardada conta como a recebida: abrir o link de novo não cria outra", () => {
    const minhas = [outraVersao, adotarRecebida(COMPLETA, "copia", true)];
    expect(procurarRecebida(COMPLETA, minhas)).toEqual({ id: "copia", igual: true });
  });
});

describe("guardar", () => {
  it("dá id novo e lembra de onde veio, sem tocar no resto", () => {
    expect(adotarRecebida(COMPLETA, "minha", false)).toEqual({
      ...COMPLETA,
      id: "minha",
      origem: COMPLETA.id,
    });
  });

  it("passa na leitura do aparelho, que recusa origem que não seja texto", () => {
    expect(lerTatica(adotarRecebida(COMPLETA, "minha", false))).toHaveProperty("origem");
    expect(() => lerTatica({ ...COMPLETA, origem: 3 })).toThrow("Origem");
  });

  it("a cópia diz que é cópia, no tamanho que o campo do nome aceita", () => {
    expect(adotarRecebida(COMPLETA, "c", true).nome).toBe(`${COMPLETA.nome} (cópia)`);
    const { nome } = adotarRecebida({ ...COMPLETA, nome: "a".repeat(60) }, "c", true);
    expect(nome).toHaveLength(60);
    expect(nome).toMatch(/a \(cópia\)$/);
    const comLuva = { ...COMPLETA, nome: `${"a".repeat(51)}🧤 da equipe` };
    expect(adotarRecebida(comLuva, "c", true).nome).toBe(`${"a".repeat(51)} (cópia)`);
  });
});
