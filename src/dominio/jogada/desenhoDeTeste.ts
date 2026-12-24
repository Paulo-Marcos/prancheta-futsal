import { ehAdversario, parteDe, POSICOES, type Desenho, type Peca } from "./jogada";
import { pontoDaBola, quadroApos, quadroDurante } from "./quadro";
import { barraDoBloqueio } from "./rastro";
import { bolaDoAdversario } from "./trajetoria";
import { distancia, QUADRA, RECORTES, type Ponto } from "../quadra/medidas";

/** O que se confere em toda tática que o app traz pronta: dá para ler, e ninguém faz o impossível. */

/** Medidas de meia quadra. Na inteira a peça e a bola são maiores, e tudo cresce junto: ver `escalaDe`. */
export const ESPACO_MINIMO_EM_METROS = 1.6;
/** Mais perto do que isto, o adversário de quem passa corta a bola com o pé. */
const ALCANCE_EM_METROS = 1;
export const SETA_MINIMA_EM_METROS = 1.4;
/** Medidas de quem desenha: a barra e o anel mudam quando a peça é você. */
const BARRA = { nossa: 1.1, voce: 1.4, grossura: 0.4, meiaLargura: 1.15 };
const RAIO_DO_DESENHO = { adversario: 0.78, nossa: 1, voce: 1.43 };
export const INSTANTES = Array.from({ length: 51 }, (_, i) => i / 50);

export function escalaDe(desenho: Desenho): number {
  return RECORTES[parteDe(desenho)].escala;
}

export function encostos(desenho: Desenho): string[] {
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

export function atropelos(desenho: Desenho): string[] {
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
export function barrasCobertas(desenho: Desenho): string[] {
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
export function cortes(desenho: Desenho): string[] {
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

export function saidasDaQuadra(desenho: Desenho): string[] {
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
