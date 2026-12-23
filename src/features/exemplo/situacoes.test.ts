import { ehAdversario, POSICOES, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { quadroApos } from "@/dominio/jogada/quadro";
import { bolaDoAdversario, comprimento, trajetoriasDoPasso } from "@/dominio/jogada/trajetoria";
import { TOLERANCIA_EM_METROS } from "@/dominio/jogada/treinarPosicao";
import { distancia, QUADRA, type Ponto } from "@/dominio/quadra/medidas";
import { marcacao } from "./marcacao";

/** Metros por segundo de quem joga por lazer: arrancada, condução e passe rasteiro firme. */
const VELOCIDADE = { corrida: 7, conducao: 5, bola: 12 };
/** Dominar e levantar a cabeça antes do próximo toque. */
const DOMINIO_EM_SEGUNDOS = 0.8;
const NOSSO_GOL: Ponto = [QUADRA.largura / 2, QUADRA.comprimento];

const variantes = [marcacao].flatMap(({ nome, variantes: opcoes }) =>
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
    const atras = defesa.outros.filter(
      (ponto) => ponto[1] > defesa.bola[1] && distancia(ponto, defesa.aperta) <= 7,
    );
    expect(atras.length).toBeGreaterThan(0);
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

function passosDe(desenho: Desenho): number[] {
  return desenho.passos.map((_, i) => i + 1);
}

function corridas(desenho: Desenho, numero: number) {
  return trajetoriasDoPasso(desenho, numero)
    .filter(({ peca }) => peca !== "bola")
    .map(({ peca, tipo, pontos }) => ({ peca, tipo, metros: comprimento(pontos) }));
}

/** Quanto dura o passo no jogo: o que a bola leva. Com ela parada, o que leva a corrida mais longa. */
function segundos(desenho: Desenho, numero: number): number {
  const passe = trajetoriasDoPasso(desenho, numero).find(({ peca }) => peca === "bola");
  if (passe) return comprimento(passe.pontos) / VELOCIDADE.bola + DOMINIO_EM_SEGUNDOS;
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
  return { bola, linha, aperta: aperta!, outros };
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
