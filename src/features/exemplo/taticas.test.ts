import { problemasDaCobranca, type Cobranca } from "@/dominio/jogada/bolaParada";
import { ehAdversario, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { pontoDaBola, quadroApos, quadroDurante } from "@/dominio/jogada/quadro";
import { rastrosDoPasso } from "@/dominio/jogada/rastro";
import { comprimento } from "@/dominio/jogada/trajetoria";
import { problemasDoDesenho } from "@/dominio/jogada/validarDesenho";
import { distancia, QUADRA, type Ponto } from "@/dominio/quadra/medidas";
import { TATICAS_DE_EXEMPLO } from "./taticas";

const ESPACO_MINIMO_EM_METROS = 1.6;
/** Mais perto do que isto, o marcador corta a bola com o pé. */
const ALCANCE_EM_METROS = 1;
/** Entre os centros de quem bloqueia e do marcador, para a barra caber no meio. */
const ESPACO_DA_BARRA_EM_METROS = 2.5;
const INSTANTES = Array.from({ length: 51 }, (_, i) => i / 50);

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

  it("passa e chuta fora do alcance dos marcadores", () => {
    expect(cortes(desenho)).toEqual([]);
  });

  it("mantém todos e a bola dentro da quadra, e só chuta para dentro do gol", () => {
    expect(saidasDaQuadra(desenho)).toEqual([]);
  });

  it("deixa espaço para a barra entre quem bloqueia e o marcador", () => {
    const apertos = cadaPasso(desenho, (numero) => {
      const { pecas } = quadroApos(desenho, numero);
      const { bloqueio } = desenho.passos[numero - 1]!;
      if (!bloqueio) return [];
      return (Object.keys(pecas) as Peca[])
        .filter(ehAdversario)
        .filter((x) => distancia(pecas[x]!, pecas[bloqueio]!) < ESPACO_DA_BARRA_EM_METROS)
        .map((x) => `a barra de ${bloqueio} cobre ${x}`);
    });
    expect(apertos).toEqual([]);
  });

  it("deixa espaço para a seta de todo passe e chute", () => {
    const caminhos = desenho.passos.flatMap((_, i) =>
      rastrosDoPasso(desenho, i + 1, "E").filter((rastro) => rastro.peca === "bola"),
    );
    expect(caminhos.length).toBeGreaterThan(0);
    for (const { pontos } of caminhos) expect(comprimento(pontos)).toBeGreaterThan(1.4);
  });

  it("diz quando usar e explica cada passo", () => {
    expect(quandoUsar).toMatch(/^Use /);
    expect(desenho.passos.every((passo) => passo.texto.length > 0)).toBe(true);
  });
});

it("leva as três táticas principais até a finalização, cada uma com duas variantes", () => {
  const principais = TATICAS_DE_EXEMPLO.filter((tatica) => tatica.tipo !== "Movimento");
  expect(principais).toHaveLength(3);
  for (const { variantes: opcoes } of principais) {
    expect(opcoes).toHaveLength(2);
    for (const { desenho } of opcoes) {
      expect(Array.isArray(desenho.passos.at(-1)!.bola)).toBe(true);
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
    expect(armacao!.texto).toMatch(/antes da cobrança/);
    expect(cobra).toBeGreaterThan(0);
    for (const passo of depois.slice(0, cobra)) expect(passo.movimentos).not.toHaveProperty("P");
  });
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

function encostos(desenho: Desenho): string[] {
  const achados: string[] = [];
  for (let passos = 0; passos <= desenho.passos.length; passos++) {
    const pecas = Object.entries(quadroApos(desenho, passos).pecas) as [Peca, Ponto][];
    for (const [nossa, ponto] of pecas.filter(([peca]) => !ehAdversario(peca))) {
      for (const [outra, dela] of pecas) {
        const metros = distancia(ponto, dela);
        if (outra !== nossa && metros < ESPACO_MINIMO_EM_METROS) {
          achados.push(`passo ${passos}: ${nossa} a ${metros.toFixed(2)} m de ${outra}`);
        }
      }
    }
  }
  return achados;
}

function atropelos(desenho: Desenho): string[] {
  return cadaPasso(desenho, (numero) => {
    const mexidas = Object.keys(desenho.passos[numero - 1]!.movimentos) as Peca[];
    const pares = mexidas.flatMap((peca) =>
      (Object.keys(desenho.inicio.pecas) as Peca[])
        .filter((outra) => ehAdversario(peca) !== ehAdversario(outra))
        .map((outra) => [peca, outra] as const),
    );
    return pares
      .filter(([peca, outra]) =>
        INSTANTES.some((t) => {
          const { pecas } = quadroDurante(desenho, numero, t);
          return distancia(pecas[peca]!, pecas[outra]!) < ESPACO_MINIMO_EM_METROS;
        }),
      )
      .map(([peca, outra]) => `${peca} passa por cima de ${outra}`);
  });
}

function cortes(desenho: Desenho): string[] {
  return cadaPasso(desenho, (numero) => {
    const conduzida = quadroApos(desenho, numero - 1).bola === quadroApos(desenho, numero).bola;
    if (conduzida) return [];
    return (Object.keys(desenho.inicio.pecas) as Peca[])
      .filter(ehAdversario)
      .filter((marcador) =>
        INSTANTES.some((t) => {
          const { pecas, bola } = quadroDurante(desenho, numero, t);
          return distancia(pecas[marcador]!, bola) < ALCANCE_EM_METROS;
        }),
      )
      .map((marcador) => `${marcador} alcança a bola`);
  });
}

function saidasDaQuadra(desenho: Desenho): string[] {
  return cadaPasso(desenho, (numero) => {
    const antes = pontoDaBola(quadroApos(desenho, numero - 1));
    const { bola } = quadroApos(desenho, numero);
    const instantes = INSTANTES.map((t) => quadroDurante(desenho, numero, t));
    const pecas = (Object.keys(desenho.inicio.pecas) as Peca[])
      .filter((peca) => instantes.some((quadro) => foraDaQuadra(quadro.pecas[peca]!)))
      .map((peca) => `${peca} sai da quadra`);
    if (typeof bola === "string") {
      const saiu = instantes.some((quadro) => foraDaQuadra(quadro.bola));
      return saiu ? [...pecas, "a bola sai da quadra"] : pecas;
    }
    const naLinhaDoGol = antes[0] + ((bola[0] - antes[0]) * antes[1]) / (antes[1] - bola[1]);
    const { esquerda, direita } = QUADRA.gol;
    const entrou = bola[1] < 0 && naLinhaDoGol > esquerda && naLinhaDoGol < direita;
    return entrou ? pecas : [...pecas, "o chute vai para fora"];
  });
}

/** A linha faz parte da quadra. A folga é só do arredondamento da conta. */
function foraDaQuadra([x, y]: Ponto): boolean {
  const folga = 0.001;
  return x < -folga || x > QUADRA.largura + folga || y < -folga;
}

function cadaPasso(desenho: Desenho, conferir: (numero: number) => string[]): string[] {
  return desenho.passos.flatMap((_, i) =>
    conferir(i + 1).map((achado) => `passo ${i + 1}: ${achado}`),
  );
}
