import { ehAdversario, POSICOES, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { pontoDaBola, quadroApos } from "@/dominio/jogada/quadro";
import { bolaDoAdversario, comprimento, trajetoriasDoPasso } from "@/dominio/jogada/trajetoria";
import { TOLERANCIA_EM_METROS } from "@/dominio/jogada/treinarPosicao";
import { distancia, QUADRA, type Ponto } from "@/dominio/quadra/medidas";
import { contraAtaque } from "./contraAtaque";
import { marcacao } from "./marcacao";
import { saidaDePressao } from "./saidaDePressao";

/** Metros por segundo de quem joga por lazer: arrancada, condução e passe rasteiro firme. */
const VELOCIDADE = { corrida: 7, conducao: 5, bola: 12 };
/** Dominar e levantar a cabeça antes do próximo toque. */
const DOMINIO_EM_SEGUNDOS = 0.8;
const NOSSO_GOL: Ponto = [QUADRA.largura / 2, QUADRA.comprimento];
const LINHA_DO_MEIO = QUADRA.meioCampo;

const variantes = [marcacao, saidaDePressao, contraAtaque].flatMap(({ nome, variantes: opcoes }) =>
  opcoes.map((variante) => ({ ...variante, nome: `${nome}, ${variante.nome}` })),
);

describe.each(variantes)("$nome", ({ desenho, quandoUsar }) => {
  it("não pede a ninguém uma corrida que não cabe no tempo do passo", () => {
    const longas = passosDe(desenho).flatMap((numero) =>
      corridas(desenho, numero)
        .filter(({ metros }) => metros > VELOCIDADE.corrida * segundos(desenho, numero) + 0.01)
        .map(({ peca, metros }) => `passo ${numero}: ${peca} corre ${metros.toFixed(1)} m`),
    );
    expect(longas).toEqual([]);
  });

  it("dá a cada posição pelo menos uma corrida que não se acerta sem estudar", () => {
    for (const posicao of POSICOES) {
      const maior = Math.max(
        ...passosDe(desenho).map((numero) =>
          distancia(
            quadroApos(desenho, numero - 1).pecas[posicao]!,
            quadroApos(desenho, numero).pecas[posicao]!,
          ),
        ),
      );
      expect([posicao, maior > TOLERANCIA_EM_METROS]).toEqual([posicao, true]);
    }
  });

  it("tem de 3 a 6 passos, com textos que cabem em duas linhas do celular", () => {
    expect(desenho.passos.length).toBeGreaterThanOrEqual(3);
    expect(desenho.passos.length).toBeLessThanOrEqual(6);
    for (const texto of [quandoUsar, ...desenho.passos.map((passo) => passo.texto)]) {
      expect(texto.length).toBeLessThanOrEqual(60);
    }
  });
});

describe("marcação em meia quadra", () => {
  const comABolaDeles = marcacao.variantes.flatMap(({ nome, desenho }) =>
    passosDe(desenho)
      .filter((numero) => ehAdversario(desenho.passos[numero - 1]!.bola as Peca))
      .map((numero) => ({ nome, numero, ...lerDefesa(desenho, numero) })),
  );

  it.each(comABolaDeles)("$nome, passo $numero: alguém aperta quem tem a bola", (defesa) => {
    expect(distancia(defesa.aperta, defesa.bola)).toBeLessThanOrEqual(3);
    // Entre quem tem a bola e o nosso gol, não ao lado nem atrás.
    expect(desvioDoGol(defesa.bola, defesa.aperta)).toBeLessThan(60);
  });

  it.each(comABolaDeles)("$nome, passo $numero: há cobertura atrás de quem aperta", (defesa) => {
    const cobrem = defesa.outros.filter((ponto) => cobre(defesa, ponto));
    expect(cobrem.length).toBeGreaterThan(0);
  });

  it("quando a frase diz que P cobre, é P quem está lá", () => {
    const ditas = comABolaDeles.filter(({ texto }) => texto.includes("P cobre"));
    expect(ditas).toHaveLength(3);
    for (const defesa of ditas) expect(cobre(defesa, defesa.pecas.P!)).toBe(true);
  });

  it.each(comABolaDeles)("$nome, passo $numero: a equipe fica compacta", ({ linha }) => {
    expect(tamanho(linha.map(([x]) => x))).toBeLessThanOrEqual(12);
    expect(tamanho(linha.map(([, y]) => y))).toBeLessThanOrEqual(10);
  });

  it("a ala do lado oposto fecha o meio quando a bola vai para a outra", () => {
    const [{ desenho }] = marcacao.variantes;
    const [direita, , esquerda] = [1, 2, 3].map((numero) => quadroApos(desenho, numero));
    expect([direita!.bola, esquerda!.bola]).toEqual(["X2", "X3"]);
    expect(Math.abs(direita!.pecas.E![0] - NOSSO_GOL[0])).toBeLessThan(3);
    expect(Math.abs(esquerda!.pecas.D![0] - NOSSO_GOL[0])).toBeLessThan(3);
  });

  it("os quatro se deslocam enquanto a bola viaja de ala a ala", () => {
    const [{ desenho }] = marcacao.variantes;
    for (const numero of [1, 2, 3]) {
      expect(Object.keys(desenho.passos[numero - 1]!.movimentos)).toEqual(
        expect.arrayContaining([...POSICOES]),
      );
    }
  });

  it("com a bola no pivô dois dobram, e E fica entre o segundo pau e quem chega nele", () => {
    const { desenho } = marcacao.variantes[1]!;
    const { pecas, bola } = quadroApos(desenho, 3);
    expect(bola).toBe("X4");
    for (const nossa of [pecas.F!, pecas.D!]) {
      expect(distancia(nossa, pecas.X4!)).toBeLessThanOrEqual(3);
    }
    const segundoPau: Ponto = [QUADRA.gol.esquerda, QUADRA.comprimento];
    expect(distancia(pecas.E!, segundoPau)).toBeLessThan(5);
    expect(distancia(pecas.E!, segundoPau)).toBeLessThan(distancia(pecas.X3!, segundoPau));
  });

  it("acaba com um dos nossos tomando a bola que era deles", () => {
    for (const { desenho } of marcacao.variantes) {
      expect(bolaDoAdversario(desenho, desenho.passos.length)).toBe(true);
      expect(POSICOES).toContain(desenho.passos.at(-1)!.bola);
    }
  });
});

describe.each(saidaDePressao.variantes)("saída com o goleiro: $nome", ({ desenho }) => {
  const largada = desenho.passos.findIndex(({ bola }) => bola !== "G") + 1;

  it("G solta a bola em até 4 segundos e não toca mais nela", () => {
    const comG = passosDe(desenho).slice(0, largada - 1);
    const total = comG.reduce((soma, numero) => soma + segundos(desenho, numero), 0);
    expect(desenho.inicio.bola).toBe("G");
    expect(total + DOMINIO_EM_SEGUNDOS).toBeLessThanOrEqual(4);
    expect(desenho.passos.slice(largada - 1).map(({ bola }) => bola)).not.toContain("G");
  });

  it("vale também como arremesso de meta: G na área e eles fora dela até a bola sair", () => {
    for (let passos = 0; passos < largada; passos++) {
      const { pecas } = quadroApos(desenho, passos);
      expect(distanciaDoNossoGol(pecas.G!)).toBeLessThan(QUADRA.raioDaArea);
      for (const [peca, ponto] of Object.entries(pecas).filter(([p]) => ehAdversario(p as Peca))) {
        expect([peca, distanciaDoNossoGol(ponto) > QUADRA.raioDaArea]).toEqual([peca, true]);
      }
    }
  });

  it("acaba no campo deles, com a bola à frente de quem pressionava", () => {
    const fim = quadroApos(desenho, desenho.passos.length);
    const [, bola] = pontoDaBola(fim, "inteira");
    expect(bola).toBeLessThan(LINHA_DO_MEIO);
    const inicio = quadroApos(desenho, 0).pecas;
    const batidos = (["X1", "X2", "X3", "X4"] as const).filter(
      (peca) => inicio[peca]![1] > LINHA_DO_MEIO && fim.pecas[peca]![1] > bola,
    );
    expect(batidos.length).toBeGreaterThanOrEqual(2);
  });
});

describe.each(contraAtaque.variantes)("contra-ataque: $nome", ({ desenho }) => {
  it("começa com a bola roubada no nosso campo", () => {
    expect(bolaDoAdversario(desenho, 1)).toBe(true);
    const roubada = quadroApos(desenho, 1);
    expect(roubada.bola).toBe("P");
    expect(pontoDaBola(roubada, "inteira")[1]).toBeGreaterThan(LINHA_DO_MEIO);
  });

  it("são três nossos contra dois do roubo até a finalização, com F na cobertura", () => {
    for (let passos = 1; passos < desenho.passos.length; passos++) {
      const quadro = quadroApos(desenho, passos);
      const [, bola] = pontoDaBola(quadro, "inteira");
      const naFrente = (["X1", "X2", "X3", "X4"] as const).filter(
        (peca) => quadro.pecas[peca]![1] < bola,
      );
      expect(naFrente.every((peca) => peca === "X3" || peca === "X4")).toBe(true);
      expect(quadro.pecas.F![1]).toBeGreaterThan(bola + 5);
    }
  });

  it("quem conduz vai pelo meio, com um de cada lado", () => {
    const { P, D, E } = quadroApos(desenho, 2).pecas;
    expect(Math.abs(P![0] - NOSSO_GOL[0])).toBeLessThan(2);
    expect(D![0] - P![0]).toBeGreaterThan(5);
    expect(P![0] - E![0]).toBeGreaterThan(5);
  });

  it("quem ficou para trás volta correndo e não alcança", () => {
    for (let passos = 2; passos < desenho.passos.length; passos++) {
      const antes = quadroApos(desenho, passos - 1).pecas;
      const quadro = quadroApos(desenho, passos);
      const bola = pontoDaBola(quadro, "inteira");
      for (const peca of ["X1", "X2"] as const) {
        expect(quadro.pecas[peca]![1]).toBeLessThanOrEqual(antes[peca]![1]);
        expect(distancia(quadro.pecas[peca]!, bola)).toBeGreaterThan(4);
      }
    }
  });
});

function passosDe(desenho: Desenho): number[] {
  return desenho.passos.map((_, i) => i + 1);
}

function corridas(desenho: Desenho, numero: number) {
  return trajetoriasDoPasso(desenho, numero)
    .filter(({ peca }) => peca !== "bola")
    .map(({ peca, tipo, pontos }) => ({ peca, tipo, metros: comprimento(pontos) }));
}

/**
 * Quanto dura o passo no jogo: o que a bola leva. Com ela parada, o que leva a corrida mais longa.
 * Quem recebe ainda domina; quem rouba precisa chegar junto com a bola.
 */
function segundos(desenho: Desenho, numero: number): number {
  const passe = trajetoriasDoPasso(desenho, numero).find(({ peca }) => peca === "bola");
  if (passe) {
    const dono = desenho.passos[numero - 1]!.bola;
    const roubada =
      bolaDoAdversario(desenho, numero) && typeof dono === "string" && !ehAdversario(dono);
    return comprimento(passe.pontos) / VELOCIDADE.bola + (roubada ? 0 : DOMINIO_EM_SEGUNDOS);
  }
  const todas = corridas(desenho, numero);
  const conducao = todas.find(({ tipo }) => tipo === "conducao");
  if (conducao) return conducao.metros / VELOCIDADE.conducao;
  return Math.max(...todas.map(({ metros }) => metros)) / VELOCIDADE.corrida;
}

function lerDefesa(desenho: Desenho, numero: number) {
  const { pecas, bola: dono } = quadroApos(desenho, numero);
  const bola = pecas[dono as Peca]!;
  const linha = POSICOES.map((posicao) => pecas[posicao]!);
  const [aperta, ...outros] = linha.toSorted((a, b) => distancia(a, bola) - distancia(b, bola));
  const { texto } = desenho.passos[numero - 1]!;
  return { texto, pecas, bola, linha, aperta: aperta!, outros };
}

/** Perto de quem aperta para chegar se a primeira marcação cair, e no caminho do nosso gol. */
function cobre(
  { aperta, bola }: Pick<ReturnType<typeof lerDefesa>, "aperta" | "bola">,
  ponto: Ponto,
) {
  const maisPertoDoGol = distancia(ponto, NOSSO_GOL) < distancia(bola, NOSSO_GOL);
  return maisPertoDoGol && distancia(ponto, aperta) <= 7;
}

/** Ângulo, em graus, entre o caminho do gol e o lugar de quem marca. */
function desvioDoGol(bola: Ponto, marcador: Ponto): number {
  const rumo = (ate: Ponto) => Math.atan2(ate[1] - bola[1], ate[0] - bola[0]);
  const graus = (Math.abs(rumo(marcador) - rumo(NOSSO_GOL)) * 180) / Math.PI;
  return Math.min(graus, 360 - graus);
}

function tamanho(valores: number[]): number {
  return Math.max(...valores) - Math.min(...valores);
}

/** A área é o que fica a 6 m do gol, contados da linha entre as traves. */
function distanciaDoNossoGol([x, y]: Ponto): number {
  const { esquerda, direita } = QUADRA.gol;
  const naLinha: Ponto = [Math.min(Math.max(x, esquerda), direita), QUADRA.comprimento];
  return distancia([x, y], naLinha);
}
