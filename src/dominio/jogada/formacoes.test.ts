import { distancia } from "../quadra/medidas";
import { alternarBloqueio, moverPeca, passarBola } from "./edicao";
import {
  alternarGoleiro,
  alternarMarcadores,
  desenharFormacao,
  FORMACOES,
  temGoleiro,
  temMarcadores,
} from "./formacoes";
import { ehAdversario, type Desenho, type Peca } from "./jogada";
import { trajetoriasDoPasso } from "./trajetoria";
import { lerDesenho } from "./validarDesenho";

const pecas = (desenho: Desenho) => Object.keys(desenho.inicio.pecas) as Peca[];

describe.each(FORMACOES)("formação %s", (formacao) => {
  const desenho = desenharFormacao(formacao);

  it("começa com os quatro da equipe e a bola com um deles", () => {
    expect(pecas(desenho).sort()).toEqual(["D", "E", "F", "P"]);
    expect(() => lerDesenho(desenho)).not.toThrow();
  });

  it("recebe marcadores e goleiro sem ninguém tapar ninguém", () => {
    const cheia = alternarGoleiro(alternarMarcadores(desenho));
    expect(pecas(cheia)).toHaveLength(10);
    expect(() => lerDesenho(cheia)).not.toThrow();
    const lugares = Object.entries(cheia.inicio.pecas);
    for (const [a, deA] of lugares) {
      for (const [b, deB] of lugares) {
        if (a < b) expect(distancia(deA, deB)).toBeGreaterThanOrEqual(1.6);
      }
    }
  });
});

describe("tirar peças opcionais", () => {
  const base: Desenho = {
    ...alternarGoleiro(alternarMarcadores(desenharFormacao("3-1"))),
    passos: [
      { texto: "", movimentos: { X1: { ate: [9, 9] }, F: { ate: [8, 15] } }, bola: "F" },
      { texto: "", movimentos: { G: { ate: [6, 19] } }, bola: "G" },
      { texto: "", movimentos: {}, bola: "E" },
    ],
  };
  const comBloqueio = alternarBloqueio(base, 1, "P");

  it("desliga os marcadores sem deixar movimento nem bloqueio nos passos", () => {
    const sem = alternarMarcadores(comBloqueio);
    expect(temMarcadores(sem)).toBe(false);
    expect(pecas(sem).some(ehAdversario)).toBe(false);
    expect(JSON.stringify(sem.passos)).not.toMatch(/X\d|GA|bloqueio/);
    expect(sem.passos[0]!.movimentos).toEqual({ F: { ate: [8, 15] } });
    expect(() => lerDesenho(sem)).not.toThrow();
  });

  it("desliga o goleiro e a bola que iria para ele fica com quem estava", () => {
    const sem = alternarGoleiro(comBloqueio);
    expect(temGoleiro(sem)).toBe(false);
    expect(sem.passos.map((passo) => passo.bola)).toEqual(["F", "F", "E"]);
    expect(JSON.stringify(sem)).not.toContain('"G"');
    expect(sem.passos[0]!.bloqueio).toBe("P");
    expect(() => lerDesenho(sem)).not.toThrow();
  });

  it("acha outro dono quando a bola começava com quem saiu", () => {
    const sem = alternarGoleiro(passarBola(comBloqueio, 0, "G"));
    expect(sem.inicio.bola).toBe("F");
  });

  it("procura lugar vazio quando o do goleiro está ocupado", () => {
    const ocupado = moverPeca(desenharFormacao("3-1"), 0, "F", [10, 20]);
    const { G, F } = alternarGoleiro(ocupado).inicio.pecas;
    expect(distancia(G!, F!)).toBeGreaterThanOrEqual(1.8);
  });
});

it("não vê passe onde a bola solta só ficou parada, mesmo lida da gravação", () => {
  const solta = passarBola(
    { ...desenharFormacao("3-1"), passos: [{ texto: "", movimentos: {}, bola: "F" }] },
    1,
    [9, 0],
  );
  const doisPassos = { ...solta, passos: [...solta.passos, { ...solta.passos[0]! }] };
  expect(trajetoriasDoPasso(JSON.parse(JSON.stringify(doisPassos)), 2)).toEqual([]);
});
