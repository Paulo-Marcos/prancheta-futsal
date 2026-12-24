import { ehAdversario, parteDe, POSICOES, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { pontoDaBola, quadroApos, quadroDurante } from "@/dominio/jogada/quadro";
import { rastrosDoPasso } from "@/dominio/jogada/rastro";
import { bolaDoAdversario, comprimento } from "@/dominio/jogada/trajetoria";
import { distancia, QUADRA, RECORTES, type Ponto } from "@/dominio/quadra/medidas";
import type { Tatica } from "@/dominio/tatica/tatica";
import { contraAtaque } from "./contraAtaque";
import { marcacao } from "./marcacao";
import { saidaDePressao } from "./saidaDePressao";

// O que a frase promete tem de estar no desenho: cada teste mede uma promessa.

type Variante = Tatica["variantes"][number];

/** Mais curta, `Setas.tsx` não a desenha: a ponta não deixa sobrar corpo. Em meia quadra; na inteira cresce. */
const SETA_VISIVEL_EM_METROS = 0.8;

const DE_LINHA = ["X1", "X2", "X3", "X4"] as const;
const [deAlaAAla, noPivoDeles] = marcacao.variantes as [Variante, Variante];
const [saidaCurta, bolaLonga] = saidaDePressao.variantes as [Variante, Variante];
const [passeNaPonta, conduz] = contraAtaque.variantes as [Variante, Variante];

describe.each([deAlaAAla, noPivoDeles, saidaCurta, bolaLonga, passeNaPonta, conduz])(
  "$nome",
  ({ desenho }) => {
    it("mostra a seta de toda corrida nossa a quem a faz", () => {
      const escondidas = passosDe(desenho).flatMap((numero) =>
        POSICOES.filter((voce) => {
          const corrida = rastrosDoPasso(desenho, numero, voce).find(({ peca }) => peca === voce);
          return (
            corrida &&
            comprimento(corrida.pontos) < SETA_VISIVEL_EM_METROS * RECORTES[parteDe(desenho)].escala
          );
        }).map((voce) => `passo ${numero}: ${voce}`),
      );
      expect(escondidas).toEqual([]);
    });

    it("não deixa um passe deles passar por um dos nossos que não o rouba", () => {
      const ignorados = passosDe(desenho)
        .filter((numero) => bolaDoAdversario(desenho, numero))
        .flatMap((numero) => {
          const { bola: fim } = quadroApos(desenho, numero);
          if (quadroApos(desenho, numero - 1).bola === fim) return [];
          return POSICOES.filter((peca) => peca !== fim)
            .filter((peca) => menorDistanciaDaBola(desenho, numero, peca) < 1.8)
            .map((peca) => `passo ${numero}: ${peca}`);
        });
      expect(ignorados).toEqual([]);
    });
  },
);

it.each([deAlaAAla, noPivoDeles, passeNaPonta])(
  "$nome: o passe roubado ia para um deles",
  ({ desenho }) => {
    const numero = passosDe(desenho).find(
      (n) => bolaDoAdversario(desenho, n) && !ehAdversario(desenho.passos[n - 1]!.bola as Peca),
    )!;
    const de = bolaEm(desenho, numero - 1);
    const ate = bolaEm(desenho, numero);
    const { pecas } = quadroApos(desenho, numero);
    const destinos = DE_LINHA.filter(
      (peca) =>
        distancia(pecas[peca]!, de) > distancia(ate, de) &&
        distanciaDoTrecho(pecas[peca]!, ate, seguir(de, ate, 8)) < 1.5,
    );
    expect(destinos).toHaveLength(1);
  },
);

describe("Saída curta", () => {
  const { desenho } = saidaCurta;

  it("o marcador da ala vai atrás de E, que corta", () => {
    const [antes, depois] = [0, 1].map((n) => quadroApos(desenho, n).pecas);
    expect(distancia(antes!.X3!, depois!.X3!)).toBeGreaterThan(6);
    expect(distancia(depois!.X3!, depois!.E!)).toBeLessThan(3.5);
  });

  it("F atrai dois ao conduzir, e um deles larga E", () => {
    const [antes, depois] = [2, 3].map((n) => quadroApos(desenho, n).pecas);
    const atraidos = DE_LINHA.filter(
      (peca) =>
        distancia(depois![peca]!, depois!.F!) < 5.5 &&
        distancia(depois![peca]!, depois!.F!) < distancia(antes![peca]!, antes!.F!),
    );
    expect(atraidos).toEqual(["X1", "X3"]);
  });
});

describe("Bola longa no pivô", () => {
  const { desenho } = bolaLonga;

  it("os três passes curtos estão tapados quando G decide lançar", () => {
    const { pecas } = quadroApos(desenho, 1);
    const bola = bolaEm(desenho, 1);
    for (const nossa of ["F", "D", "E"] as const) {
      const tapam = DE_LINHA.filter(
        (peca) => distanciaDoTrecho(pecas[peca]!, bola, pecas[nossa]!) < 1,
      );
      expect([nossa, tapam.length]).toEqual([nossa, 1]);
    }
  });

  it("três sobem e só um fica com P", () => {
    const { pecas } = quadroApos(desenho, 1);
    const subiram = DE_LINHA.filter((peca) => pecas[peca]![1] > QUADRA.meioCampo + 5);
    expect(subiram).toEqual(["X1", "X2", "X3"]);
    expect(distancia(pecas.X4!, pecas.P!)).toBeLessThan(4);
  });
});

it.each([saidaCurta, bolaLonga])("$nome: D e E sobem desde que a bola vai a P", ({ desenho }) => {
  const recebe = desenho.passos.findIndex(({ bola }) => bola === "P") + 1;
  expect(recebe).toBeGreaterThan(0);
  for (const numero of passosDe(desenho).slice(recebe - 1)) {
    expect(paramNoPasso(desenho, numero)).toEqual([]);
  }
});

it.each([saidaCurta, bolaLonga])(
  "$nome: quem pressionava fica para trás da bola",
  ({ desenho }) => {
    const { pecas } = quadroApos(desenho, desenho.passos.length);
    const [, bola] = bolaEm(desenho, desenho.passos.length);
    for (const peca of ["X1", "X2", "X3"] as const) {
      expect([peca, pecas[peca]![1] - bola > 2]).toEqual([peca, true]);
    }
  },
);

describe("Contra-ataque: o que o marcador faz decide a variante", () => {
  it.each([passeNaPonta, conduz])(
    "$nome: D e E correm do roubo ao passe ou chute",
    ({ desenho }) => {
      const soltura = desenho.passos.findIndex(({ bola }, i) => i > 0 && bola !== "P") + 1;
      expect(soltura).toBeGreaterThan(2);
      for (let numero = 2; numero < soltura; numero++)
        expect(paramNoPasso(desenho, numero)).toEqual([]);
    },
  );

  it("em Passe na ponta, um sai em P e deixa D livre", () => {
    const [antes, depois, passe] = [2, 3, 4].map((n) => quadroApos(passeNaPonta.desenho, n).pecas);
    expect(depois!.P).toEqual(antes!.P);
    const aproximou = distancia(antes!.X4!, antes!.P!) - distancia(depois!.X4!, depois!.P!);
    expect(aproximou).toBeGreaterThan(2);
    for (const nossa of POSICOES) {
      const maior = distancia(antes!.X4!, depois!.X4!) > distancia(antes![nossa]!, depois![nossa]!);
      expect([nossa, maior]).toEqual([nossa, true]);
    }
    expect(distancia(depois!.X4!, depois!.P!)).toBeLessThan(4);
    for (const peca of DE_LINHA) {
      expect([peca, distancia(depois![peca]!, depois!.D!) > 4]).toEqual([peca, true]);
      expect([peca, distancia(passe![peca]!, passe!.D!) > 4]).toEqual([peca, true]);
    }
  });

  it("em Passe na ponta, é D quem entra para o rebote, no lado oposto ao de E", () => {
    const { desenho } = passeNaPonta;
    const gol: Ponto = [QUADRA.largura / 2, 0];
    const [antes, depois] = [5, 6].map((n) => quadroApos(desenho, n).pecas);
    expect(desenho.passos[5]!.texto).toContain("D entra para o rebote");
    // A área se mede da trave.
    expect(distancia(depois!.D!, [QUADRA.gol.direita, 0])).toBeLessThan(6);
    expect(distancia(depois!.D!, gol)).toBeLessThan(distancia(antes!.D!, gol) - 3);
    expect(depois!.D![0]).toBeGreaterThan(QUADRA.largura / 2);
    expect(depois!.E![0]).toBeLessThan(QUADRA.largura / 2);
    expect(depois!.P).toEqual(antes!.P);
  });

  it("em Conduz e finaliza, os dois recuam, abrem e ninguém sai em P", () => {
    const [roubo, recuo, perto] = [1, 2, 3].map((n) => quadroApos(conduz.desenho, n).pecas);
    const abertura = (pecas: typeof roubo) => pecas!.X4![0] - pecas!.X3![0];
    expect(abertura(recuo) - abertura(roubo)).toBeGreaterThan(3);
    for (const peca of ["X3", "X4"] as const) {
      expect(recuo![peca]![1]).toBeLessThan(roubo![peca]![1] - 5);
      expect(perto![peca]![1]).toBeLessThanOrEqual(recuo![peca]![1]);
      expect(distancia(perto![peca]!, perto!.P!)).toBeGreaterThan(4);
    }
  });

  it("no cruzamento, quem fecha o segundo pau não se afasta do gol", () => {
    const gol: Ponto = [QUADRA.largura / 2, 0];
    const [antes, depois] = [4, 5].map((n) => quadroApos(passeNaPonta.desenho, n).pecas.X3!);
    expect(distancia(depois!, gol)).toBeLessThan(distancia(antes!, gol));
  });
});

function passosDe(desenho: Desenho): number[] {
  return desenho.passos.map((_, i) => i + 1);
}

/** De D e E, quem não sobe mais de 2 m no passo: na transição, quem apoia não para. */
function paramNoPasso(desenho: Desenho, numero: number): string[] {
  const [antes, depois] = [numero - 1, numero].map((n) => quadroApos(desenho, n).pecas);
  return (["D", "E"] as const)
    .filter((peca) => antes![peca]![1] - depois![peca]![1] <= 2)
    .map((peca) => `passo ${numero}: ${peca}`);
}

function bolaEm(desenho: Desenho, passos: number): Ponto {
  return pontoDaBola(quadroApos(desenho, passos), parteDe(desenho));
}

function menorDistanciaDaBola(desenho: Desenho, numero: number, peca: Peca): number {
  const instantes = Array.from({ length: 41 }, (_, i) => quadroDurante(desenho, numero, i / 40));
  return Math.min(...instantes.map(({ pecas, bola }) => distancia(pecas[peca]!, bola)));
}

/** O ponto que a bola alcançaria se seguisse reto por mais `metros`. */
function seguir(de: Ponto, ate: Ponto, metros: number): Ponto {
  const fator = metros / distancia(de, ate);
  return [ate[0] + (ate[0] - de[0]) * fator, ate[1] + (ate[1] - de[1]) * fator];
}

function distanciaDoTrecho(ponto: Ponto, de: Ponto, ate: Ponto): number {
  const [dx, dy] = [ate[0] - de[0], ate[1] - de[1]];
  const fracao = ((ponto[0] - de[0]) * dx + (ponto[1] - de[1]) * dy) / (dx * dx + dy * dy);
  const t = Math.min(1, Math.max(0, fracao));
  return distancia(ponto, [de[0] + dx * t, de[1] + dy * t]);
}
