import { problemasDaCobranca, type Cobranca } from "@/dominio/jogada/bolaParada";
import { ehAdversario, parteDe, POSICOES, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { pontoDaBola, quadroApos, quadroDurante } from "@/dominio/jogada/quadro";
import { barraDoBloqueio, rastrosDoPasso } from "@/dominio/jogada/rastro";
import { bolaDoAdversario, comprimento } from "@/dominio/jogada/trajetoria";
import { problemasDoDesenho } from "@/dominio/jogada/validarDesenho";
import { distancia, QUADRA, RECORTES, type Ponto } from "@/dominio/quadra/medidas";
import { TATICAS_DE_EXEMPLO } from "./taticas";

/** Medidas de meia quadra. Na inteira a peça e a bola são maiores, e tudo cresce junto: ver `escalaDe`. */
const ESPACO_MINIMO_EM_METROS = 1.6;
/** Mais perto do que isto, o adversário de quem passa corta a bola com o pé. */
const ALCANCE_EM_METROS = 1;
const SETA_MINIMA_EM_METROS = 1.4;
/** Medidas de quem desenha: a barra e o anel mudam quando a peça é você. */
const BARRA = { nossa: 1.1, voce: 1.4, grossura: 0.4, meiaLargura: 1.15 };
const RAIO_DO_DESENHO = { adversario: 0.78, nossa: 1, voce: 1.43 };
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
  expect(principais).toHaveLength(4);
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

function escalaDe(desenho: Desenho): number {
  return RECORTES[parteDe(desenho)].escala;
}

function encostos(desenho: Desenho): string[] {
  const achados: string[] = [];
  const espaco = ESPACO_MINIMO_EM_METROS * escalaDe(desenho);
  for (let passos = 0; passos <= desenho.passos.length; passos++) {
    const pecas = Object.entries(quadroApos(desenho, passos).pecas) as [Peca, Ponto][];
    for (const [nossa, ponto] of pecas.filter(([peca]) => !ehAdversario(peca))) {
      for (const [outra, dela] of pecas) {
        const metros = distancia(ponto, dela);
        if (outra !== nossa && metros < espaco) {
          achados.push(`passo ${passos}: ${nossa} a ${metros.toFixed(2)} m de ${outra}`);
        }
      }
    }
  }
  return achados;
}

function atropelos(desenho: Desenho): string[] {
  const espaco = ESPACO_MINIMO_EM_METROS * escalaDe(desenho);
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
          return distancia(pecas[peca]!, pecas[outra]!) < espaco;
        }),
      )
      .map(([peca, outra]) => `${peca} passa por cima de ${outra}`);
  });
}

/** A barra já nasce no destino, com as peças ainda a caminho: vale o passo inteiro, para cada "Eu sou". */
function barrasCobertas(desenho: Desenho): string[] {
  return cadaPasso(desenho, (numero) => {
    const barra = barraDoBloqueio(desenho, numero);
    if (!barra) return [];
    const outras = (Object.keys(desenho.inicio.pecas) as Peca[]).filter((p) => p !== barra.quem);
    return [null, ...POSICOES].flatMap((voce) =>
      outras
        .filter((peca) => {
          const raio = ehAdversario(peca) ? "adversario" : peca === voce ? "voce" : "nossa";
          return INSTANTES.some((t) => {
            const ponto = quadroDurante(desenho, numero, t).pecas[peca]!;
            const perto = distanciaDaBarra(barra, barra.quem === voce, ponto, escalaDe(desenho));
            return perto < RAIO_DO_DESENHO[raio];
          });
        })
        .map((peca) => `a barra de ${barra.quem} cobre ${peca} quando você é ${voce}`),
    );
  });
}

function distanciaDaBarra(
  { centro, angulo }: NonNullable<ReturnType<typeof barraDoBloqueio>>,
  ehVoce: boolean,
  [x, y]: Ponto,
  escala: number,
): number {
  const radianos = (angulo * Math.PI) / 180;
  const [dx, dy] = [(x - centro[0]) / escala, (y - centro[1]) / escala];
  const aFrente = dx * Math.cos(radianos) + dy * Math.sin(radianos);
  const aoLado = Math.abs(dy * Math.cos(radianos) - dx * Math.sin(radianos));
  const perto = ehVoce ? BARRA.voce : BARRA.nossa;
  return Math.hypot(
    Math.max(perto - aFrente, aFrente - perto - BARRA.grossura, 0),
    Math.max(aoLado - BARRA.meiaLargura, 0),
  );
}

/** Quem toma a bola é o único do outro lado que a alcança: outro no caminho a teria cortado antes. */
function cortes(desenho: Desenho): string[] {
  const alcance = ALCANCE_EM_METROS * escalaDe(desenho);
  return cadaPasso(desenho, (numero) => {
    const { bola: recebedor } = quadroApos(desenho, numero);
    if (quadroApos(desenho, numero - 1).bola === recebedor) return [];
    const deles = bolaDoAdversario(desenho, numero);
    return (Object.keys(desenho.inicio.pecas) as Peca[])
      .filter((peca) => ehAdversario(peca) !== deles && peca !== recebedor)
      .filter((peca) =>
        INSTANTES.some((t) => {
          const { pecas, bola } = quadroDurante(desenho, numero, t);
          return distancia(pecas[peca]!, bola) < alcance;
        }),
      )
      .map((peca) => `${peca} alcança a bola`);
  });
}

function saidasDaQuadra(desenho: Desenho): string[] {
  return cadaPasso(desenho, (numero) => {
    const parte = parteDe(desenho);
    const foraDaQuadra = foraDasLinhas(RECORTES[parte].linhas);
    const antes = pontoDaBola(quadroApos(desenho, numero - 1), parte);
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
function foraDasLinhas([de, ate]: readonly [number, number]) {
  const folga = 0.001;
  return ([x, y]: Ponto) =>
    x < -folga || x > QUADRA.largura + folga || y < de - folga || y > ate + folga;
}

function cadaPasso(desenho: Desenho, conferir: (numero: number) => string[]): string[] {
  return desenho.passos.flatMap((_, i) =>
    conferir(i + 1).map((achado) => `passo ${i + 1}: ${achado}`),
  );
}
