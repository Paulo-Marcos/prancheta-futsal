import {
  atropelos,
  barrasCobertas,
  cortes,
  encostos,
  saidasDaQuadra,
  SETA_MINIMA_EM_METROS,
} from "@/dominio/jogada/desenhoDeTeste";
import { descreverAcao } from "@/dominio/jogada/acaoDaPosicao";
import { POSICOES } from "@/dominio/jogada/jogada";
import { quadroApos } from "@/dominio/jogada/quadro";
import { rastrosDoPasso } from "@/dominio/jogada/rastro";
import { comprimento } from "@/dominio/jogada/trajetoria";
import { conferirToque } from "@/dominio/jogada/treinarPosicao";
import { problemasDoDesenho } from "@/dominio/jogada/validarDesenho";
import { distancia } from "@/dominio/quadra/medidas";
import { lerTatica } from "@/dominio/tatica/lerTatica";
import { montarGuardada } from "./guardada";
import { INICIO, TATICA_DO_TUTORIAL } from "./tatica";

const { desenho } = TATICA_DO_TUTORIAL.variantes[0];

it("segue as regras das que o app traz prontas", () => {
  expect(problemasDoDesenho(JSON.parse(JSON.stringify(desenho)))).toEqual([]);
  expect(encostos(desenho)).toEqual([]);
  expect(atropelos(desenho)).toEqual([]);
  expect(cortes(desenho)).toEqual([]);
  expect(saidasDaQuadra(desenho)).toEqual([]);
  expect(barrasCobertas(desenho)).toEqual([]);
  const bola = desenho.passos.flatMap((_, i) =>
    rastrosDoPasso(desenho, i + 1, "E").filter(({ peca }) => peca === "bola"),
  );
  expect(bola).toHaveLength(2);
  for (const { pontos } of bola) {
    expect(comprimento(pontos)).toBeGreaterThan(SETA_MINIMA_EM_METROS);
  }
});

it.each(POSICOES)("no primeiro passo, %s corre mais do que os 2 m que Treinar perdoa", (voce) => {
  const { ate } = desenho.passos[0]!.movimentos[voce]!;
  expect(distancia(desenho.inicio.pecas[voce]!, ate)).toBeGreaterThan(2);
});

it.each(POSICOES)("em Treinar, %s tem uma corrida e um passo de ficar no lugar", (voce) => {
  const respostas = desenho.passos.map((_, i) => {
    const agora = quadroApos(desenho, i).pecas[voce]!;
    // Quem não saiu do lugar só acerta onde é para ficar.
    return conferirToque(desenho, i, voce, agora);
  });
  expect(respostas[0]).toMatchObject({ acertou: false, ficaParado: false });
  expect(respostas[1]).toMatchObject({ acertou: true, ficaParado: true });
});

it("o que os passos dizem é o que acontece neles", () => {
  const acoes = (numero: number) => POSICOES.map((voce) => descreverAcao(desenho, numero, voce));
  expect(acoes(1)).toEqual(["Você conduz", "Você corre", "Você corre", "Você corre"]);
  expect(acoes(2)).toEqual(["Você passa", "Você recebe", "Você fica parado", "Você fica parado"]);
  expect(acoes(3)).toEqual(["Você fica parado", "Você finaliza", "Você corre", "Você fica parado"]);
});

describe("a tática que a pessoa guarda", () => {
  const montado = { ...INICIO, passos: desenho.passos.slice(0, 1) };
  it("é uma tática como outra qualquer, com o passo que ela montou", () => {
    const guardada = montarGuardada("abc", montado, []);
    expect(guardada).toMatchObject({ id: "abc", nome: "Minha tática" });
    expect(guardada.variantes[0].desenho).toBe(montado);
    expect(lerTatica(JSON.parse(JSON.stringify(guardada)))).toEqual(guardada);
  });

  it("não repete nome que já existe", () => {
    const primeira = montarGuardada("a", montado, []);
    const segunda = montarGuardada("b", montado, [primeira]);
    expect(segunda.nome).toBe("Minha tática 2");
    expect(montarGuardada("c", montado, [segunda, primeira]).nome).toBe("Minha tática 3");
  });
});
