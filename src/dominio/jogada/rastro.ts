import { distancia, RECORTES, type Ponto } from "../quadra/medidas";
import { ehAdversario, parteDe, type Desenho, type Peca, type Posicao } from "./jogada";
import { quadroApos } from "./quadro";
import { aparar, bolaDoAdversario, trajetoriasDoPasso, type Trajetoria } from "./trajetoria";

/** De quem é o movimento. Decide a cor da seta e quem fica por cima. */
export type DonoDoRastro = "adversario" | "nossa" | "voce";

export type Rastro = Trajetoria & {
  dono: DonoDoRastro;
  /** Onde a peça estava antes do passo. A bola não deixa marca. */
  origem?: Ponto;
};

/** Espaço entre a ponta da seta e o centro da peça, em metros. A escolhida tem anel, então pede mais. */
const FOLGA_NA_CHEGADA: Record<DonoDoRastro, number> = { adversario: 0.95, nossa: 1.2, voce: 1.35 };
const FOLGA_NA_SAIDA: Record<DonoDoRastro, number> = { adversario: 0.6, nossa: 0.95, voce: 0.95 };
const FOLGA_DA_BOLA = { saida: 0.6, chegadaSolta: 0.8, alemDaPeca: 0.05 };

const ORDEM: Record<DonoDoRastro, number> = { adversario: 0, nossa: 1, voce: 2 };
const ordemDe = (rastro: Rastro) => (rastro.peca === "bola" ? 3 : ORDEM[rastro.dono]);

/** Setas do passo já recortadas na borda das peças, na ordem de desenho: a última fica por cima. */
export function rastrosDoPasso(desenho: Desenho, numero: number, voce: Posicao | null): Rastro[] {
  const antes = quadroApos(desenho, numero - 1);
  const { bola } = quadroApos(desenho, numero);
  const { escala } = RECORTES[parteDe(desenho)];
  const aparado = (pontos: Ponto[], saida: number, chegada: number) =>
    aparar(pontos, saida * escala, chegada * escala);
  return trajetoriasDoPasso(desenho, numero)
    .map((trajetoria): Rastro => {
      const { peca, pontos } = trajetoria;
      if (peca === "bola") {
        const chegada =
          typeof bola === "string"
            ? FOLGA_NA_CHEGADA[donoDe(bola, voce)] + FOLGA_DA_BOLA.alemDaPeca
            : FOLGA_DA_BOLA.chegadaSolta;
        return {
          ...trajetoria,
          dono: bolaDoAdversario(desenho, numero) ? "adversario" : "nossa",
          pontos: aparado(pontos, FOLGA_DA_BOLA.saida, chegada),
        };
      }
      const dono = donoDe(peca, voce);
      return {
        ...trajetoria,
        dono,
        origem: antes.pecas[peca],
        pontos: aparado(pontos, FOLGA_NA_SAIDA[dono], FOLGA_NA_CHEGADA[dono]),
      };
    })
    .sort((a, b) => ordemDe(a) - ordemDe(b));
}

function donoDe(peca: Peca, voce: Posicao | null): DonoDoRastro {
  if (ehAdversario(peca)) return "adversario";
  return peca === voce ? "voce" : "nossa";
}

/** Barra na frente de quem bloqueia, virada para o marcador mais perto. Ângulo em graus. */
export function barraDoBloqueio(
  desenho: Desenho,
  numero: number,
): { quem: Posicao; centro: Ponto; angulo: number } | null {
  const quem = desenho.passos[numero - 1]?.bloqueio;
  if (!quem) return null;
  const { pecas } = quadroApos(desenho, numero);
  const centro = pecas[quem];
  if (!centro) return null;
  const [marcador] = (Object.entries(pecas) as [Peca, Ponto][])
    .filter(([peca]) => peca.startsWith("X"))
    .map(([, ponto]) => ponto)
    .sort((a, b) => distancia(a, centro) - distancia(b, centro));
  if (!marcador) return null;
  const radianos = Math.atan2(marcador[1] - centro[1], marcador[0] - centro[0]);
  return { quem, centro, angulo: (radianos * 180) / Math.PI };
}
