import { problemasDaCobranca, type Cobranca } from "@/dominio/jogada/bolaParada";
import {
  atropelos,
  barrasCobertas,
  cortes,
  encostos,
  escalaDe,
  ESPACO_MINIMO_EM_METROS,
  INSTANTES,
  saidasDaQuadra,
  SETA_MINIMA_EM_METROS,
} from "@/dominio/jogada/desenhoDeTeste";
import { POSICOES } from "@/dominio/jogada/jogada";
import { quadroDurante } from "@/dominio/jogada/quadro";
import { barraDoBloqueio, rastrosDoPasso } from "@/dominio/jogada/rastro";
import { comprimento } from "@/dominio/jogada/trajetoria";
import { problemasDoDesenho } from "@/dominio/jogada/validarDesenho";
import { TATICAS_DE_EXEMPLO } from "./taticas";

const variantes = TATICAS_DE_EXEMPLO.flatMap((tatica) =>
  tatica.variantes.map((variante) => ({
    ...variante,
    nome: `${tatica.nome}, ${variante.nome}`,
  })),
);

describe.each(variantes)("$nome", ({ desenho, quandoUsar }) => {
  it("passa na validação de quem lê de fora", () => {
    expect(problemasDoDesenho(JSON.parse(JSON.stringify(desenho)))).toEqual([]);
  });

  it("deixa cada peça nossa legível ao fim de todo passo", () => {
    expect(encostos(desenho)).toEqual([]);
  });

  it("não faz ninguém atravessar um marcador no meio da corrida", () => {
    expect(atropelos(desenho)).toEqual([]);
  });

  it("passa e chuta fora do alcance de quem está sem a bola, menos de quem a rouba", () => {
    expect(cortes(desenho)).toEqual([]);
  });

  it("mantém todos e a bola dentro da quadra, e só chuta para dentro do gol", () => {
    expect(saidasDaQuadra(desenho)).toEqual([]);
  });

  it("não põe a barra do bloqueio em cima de ninguém", () => {
    expect(barrasCobertas(desenho)).toEqual([]);
  });

  it("deixa espaço para a seta de todo passe e chute", () => {
    const caminhos = desenho.passos.flatMap((_, i) =>
      rastrosDoPasso(desenho, i + 1, "E").filter((rastro) => rastro.peca === "bola"),
    );
    expect(caminhos.length).toBeGreaterThan(0);
    for (const { pontos } of caminhos) {
      expect(comprimento(pontos)).toBeGreaterThan(SETA_MINIMA_EM_METROS * escalaDe(desenho));
    }
  });

  it("diz quando usar e explica cada passo", () => {
    expect(quandoUsar).toMatch(/^Use /);
    expect(desenho.passos.every((passo) => passo.texto.length > 0)).toBe(true);
  });
});

/** Onde a tática não é de finalizar, ela acaba quando a situação se resolve. */
const SEM_FINALIZACAO = ["Marcação", "Saída de pressão"];

it("leva as táticas principais até o fim, cada uma com duas variantes", () => {
  const principais = TATICAS_DE_EXEMPLO.filter((tatica) => tatica.tipo !== "Movimentação");
  expect(principais).toHaveLength(6);
  for (const { tipo, variantes: opcoes } of principais) {
    expect(opcoes).toHaveLength(2);
    for (const { desenho } of opcoes) {
      const { bola } = desenho.passos.at(-1)!;
      if (SEM_FINALIZACAO.includes(tipo)) expect(POSICOES).toContain(bola);
      else expect(Array.isArray(bola)).toBe(true);
    }
  }
});

describe.each<[id: string, cobranca: Cobranca]>([
  ["escanteio-com-bloqueio", "escanteio"],
  ["lateral-com-paralela", "lateral"],
])("bola parada: %s", (id, cobranca) => {
  const opcoes = TATICAS_DE_EXEMPLO.find((tatica) => tatica.id === id)!.variantes;

  it.each(opcoes)("$nome cobra dentro da regra", ({ desenho }) => {
    expect(problemasDaCobranca(desenho, cobranca)).toEqual([]);
  });

  it.each(opcoes)("$nome: P arma o bloqueio antes da cobrança e fica parado", ({ desenho }) => {
    const [armacao, ...depois] = desenho.passos;
    const cobra = depois.findIndex((passo) => passo.bola !== desenho.inicio.bola);
    expect(armacao!.movimentos).toHaveProperty("P");
    expect(armacao!.bola).toBe(desenho.inicio.bola);
    expect(barraDoBloqueio(desenho, 1)).toMatchObject({ quem: "P" });
    const corrida = rastrosDoPasso(desenho, 1, "P").find(({ peca }) => peca === "P")!;
    expect(comprimento(corrida.pontos)).toBeGreaterThan(1);
    expect(armacao!.texto).toMatch(/antes da cobrança/);
    expect(cobra).toBeGreaterThan(0);
    for (const passo of depois.slice(0, cobra)) expect(passo.movimentos).not.toHaveProperty("P");
  });
});

it("tira a barra quando o marcador já deu a volta no bloqueio", () => {
  const [segundoPau, paraTras] = TATICAS_DE_EXEMPLO[0]!.variantes;
  expect(barraDoBloqueio(segundoPau.desenho, 2)).not.toBeNull();
  expect(barraDoBloqueio(paraTras!.desenho, 2)).toBeNull();
});

it("na Diagonal, D passa por trás do marcador, entre ele e o gol", () => {
  const { desenho } = TATICAS_DE_EXEMPLO.find(({ id }) => id === "diagonal")!.variantes[0];
  const cruzamento = INSTANTES.map((t) => quadroDurante(desenho, 2, t).pecas).find(
    ({ D, X2 }) => D![0] <= X2![0],
  )!;
  expect(cruzamento.X2![1] - cruzamento.D![1]).toBeGreaterThan(ESPACO_MINIMO_EM_METROS);
});

it("não repete identificador, que vira endereço da página", () => {
  const ids = TATICAS_DE_EXEMPLO.map((tatica) => tatica.id);
  expect(new Set(ids).size).toBe(ids.length);
});
