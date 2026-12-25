import { POSICOES, type Posicao } from "@/dominio/jogada/jogada";
import { quadroApos } from "@/dominio/jogada/quadro";
import { rastrosDoPasso } from "@/dominio/jogada/rastro";
import { comprimento } from "@/dominio/jogada/trajetoria";
import { conferirToque } from "@/dominio/jogada/treinarPosicao";
import { distancia, type Ponto } from "@/dominio/quadra/medidas";
import { explicarResposta, LICOES_DO_TREINO } from "./frases";
import { TATICA_DO_TUTORIAL } from "./tatica";

const responder = (acertou: boolean, ficaParado: boolean) => ({
  acertou,
  ficaParado,
  distanciaEmMetros: 1,
});

it("cada resposta ensina uma coisa, e a de quem erra não é a de quem acerta", () => {
  expect(explicarResposta(responder(true, false), false)).toBe(
    "Até 2 m de distância conta como certo.",
  );
  expect(explicarResposta(responder(false, false), false)).toMatch(/^A sua seta amarela/);
  expect(explicarResposta(responder(false, false), true)).toMatch(/^Neste passo você corre/);
  expect(explicarResposta(responder(true, true), true)).toMatch(/^Nem todo passo é de correr/);
  expect(explicarResposta(responder(false, true), false)).toMatch(/toque em Fico parado/);
  expect(new Set(LICOES_DO_TREINO).size).toBe(5);
});

describe("o que a frase aponta é o que se vê quando as peças param", () => {
  const { desenho } = TATICA_DO_TUTORIAL.variantes[0];
  /** O que fica à vista de uma posição no fim do passo: a peça dela cobre a marca do ponto combinado. */
  function olhar(voce: Posicao, passo: number) {
    const combinado = quadroApos(desenho, passo).pecas[voce]!;
    const caminho = rastrosDoPasso(desenho, passo, voce).find(({ dono }) => dono === "voce");
    return { combinado, seta: caminho?.pontos ?? [], tracejado: caminho?.origem };
  }
  const LONGE: Ponto = [19, 19];
  /** A ponta da seta. Menor do que isto não há corpo, e ela não mostra de onde veio. */
  const PONTA_EM_METROS = 1.08;

  it.each(POSICOES.flatMap((voce) => [1, 2, 3].map((passo) => [voce, passo] as const)))(
    "%s, no passo %i",
    (voce, passo) => {
      const parado = quadroApos(desenho, passo - 1).pecas[voce]!;
      const frases = [
        explicarResposta(conferirToque(desenho, passo - 1, voce, LONGE), false),
        explicarResposta(conferirToque(desenho, passo - 1, voce, parado), true),
      ];
      const { combinado, seta, tracejado } = olhar(voce, passo);
      for (const frase of frases) {
        if (/tracejado/.test(frase)) expect(tracejado).toEqual(combinado);
        if (!/seta amarela/.test(frase)) continue;
        expect(comprimento(seta)).toBeGreaterThan(PONTA_EM_METROS);
        // Ela para na borda da peça, que está no ponto combinado.
        expect(distancia(seta.at(-1)!, combinado)).toBeLessThan(1.4);
      }
      // Quem errou o lugar de uma corrida é levado até ela.
      const correu = desenho.passos[passo - 1]!.movimentos[voce] !== undefined;
      expect(frases.filter((frase) => /seta amarela/.test(frase))).toHaveLength(correu ? 2 : 0);
    },
  );

  it.each(POSICOES)(
    "em Assistir, %s tem a linha amarela, as brancas, o passe e o chute",
    (voce) => {
      const donos = (passo: number) =>
        rastrosDoPasso(desenho, passo, voce).map(({ dono, tipo }) => `${dono} ${tipo}`);
      const [primeiro, segundo, terceiro] = desenho.passos.map(({ texto }) => texto);
      expect(primeiro).toMatch(/linha amarela .* brancas/);
      expect(donos(1).filter((dono) => dono.startsWith("voce"))).toHaveLength(1);
      expect(donos(1).filter((dono) => dono.startsWith("nossa"))).toHaveLength(3);
      expect(segundo).toMatch(/^Linha tracejada é passe/);
      expect(donos(2)).toContain("nossa passe");
      expect(terceiro).toMatch(/^Linha grossa é chute/);
      expect(donos(3)).toContain("nossa chute");
    },
  );
});
