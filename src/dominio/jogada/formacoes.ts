import { dentroDaQuadra, distancia, misturar, QUADRA, type Ponto } from "../quadra/medidas";
import { semMovimentoDe } from "./edicao";
import {
  ehAdversario,
  POSICOES,
  VERSAO_DO_DESENHO,
  type Bola,
  type Desenho,
  type Passo,
  type Peca,
  type Posicao,
} from "./jogada";

export const FORMACOES = ["3-1", "4-0", "2-2", "Escanteio", "Lateral"] as const;
export type Formacao = (typeof FORMACOES)[number];

type Largada = { pecas: Record<Posicao, Ponto>; bola: Posicao };

const LARGADAS: Record<Formacao, Largada> = {
  "3-1": { pecas: { F: [10, 17.5], D: [16.5, 13], E: [3.5, 13], P: [10, 5.5] }, bola: "F" },
  "4-0": { pecas: { F: [7.4, 15.4], D: [17, 12], E: [3, 12], P: [12.6, 15.4] }, bola: "F" },
  "2-2": { pecas: { F: [5.4, 16], D: [14.6, 16], E: [5.4, 7], P: [14.6, 7] }, bola: "F" },
  Escanteio: { pecas: { D: [19.4, 0.6], P: [9, 7], E: [5, 10], F: [12, 13] }, bola: "D" },
  Lateral: { pecas: { D: [19.7, 12], P: [11.5, 9.5], E: [13.4, 16.2], F: [7.6, 14.6] }, bola: "D" },
};

/** Posição de largada só com a equipe. Os marcadores entram à parte, porque são opcionais. */
export function desenharFormacao(formacao: Formacao): Desenho {
  const { pecas, bola } = LARGADAS[formacao];
  return { versao: VERSAO_DO_DESENHO, inicio: { pecas, bola }, passos: [] };
}

export function temMarcadores({ inicio }: Desenho): boolean {
  return (Object.keys(inicio.pecas) as Peca[]).some(ehAdversario);
}

export function temGoleiro({ inicio }: Desenho): boolean {
  return inicio.pecas.G !== undefined;
}

/** Quatro marcadores, cada um entre o seu atleta e o gol, e o goleiro deles. */
export function alternarMarcadores(desenho: Desenho): Desenho {
  if (temMarcadores(desenho)) return tirar(desenho, ehAdversario);
  let novo = colocar(desenho, "GA", [10, 0.8]);
  POSICOES.forEach((posicao, i) => {
    const atleta = desenho.inicio.pecas[posicao];
    if (atleta) novo = colocar(novo, `X${i + 1}` as Peca, lugarDoMarcador(atleta));
  });
  return novo;
}

export function alternarGoleiro(desenho: Desenho): Desenho {
  return temGoleiro(desenho)
    ? tirar(desenho, (peca) => peca === "G")
    : colocar(desenho, "G", [10, QUADRA.meioCampo]);
}

const GOL: Ponto = [10, 0];
/** Perto do gol, o marcador fica atrás de quem ele marca, tirando o passe. */
const PERTO_DO_GOL = 8;

function lugarDoMarcador(atleta: Ponto): Ponto {
  const metros = distancia(atleta, GOL);
  return misturar(atleta, GOL, metros < PERTO_DO_GOL ? -1.9 / metros : 0.27);
}

function colocar(desenho: Desenho, peca: Peca, ponto: Ponto): Desenho {
  const { inicio } = desenho;
  const lugar = lugarLivre(ponto, Object.values(inicio.pecas));
  return { ...desenho, inicio: { ...inicio, pecas: { ...inicio.pecas, [peca]: lugar } } };
}

/** Mais perto do que isto, uma peça tapa a letra da outra. */
const ESPACO_EM_METROS = 1.8;

/** O lugar pedido ou, se já tem gente, o mais perto em volta. */
function lugarLivre(pedido: Ponto, ocupados: Ponto[]): Ponto {
  for (let raio = 0; raio <= QUADRA.meioCampo; raio += 0.5) {
    for (let volta = 0; volta < 16; volta++) {
      const angulo = (volta * Math.PI) / 8;
      const lugar = dentroDaQuadra([
        pedido[0] + raio * Math.cos(angulo),
        pedido[1] + raio * Math.sin(angulo),
      ]);
      if (ocupados.every((outro) => distancia(outro, lugar) >= ESPACO_EM_METROS)) return lugar;
    }
  }
  return dentroDaQuadra(pedido);
}

/** Tira as peças da quadra e de todos os passos, com a bola e o bloqueio que dependiam delas. */
function tirar(desenho: Desenho, sai: (peca: Peca) => boolean): Desenho {
  const todas = Object.entries(desenho.inicio.pecas) as [Peca, Ponto][];
  const pecas = Object.fromEntries(todas.filter(([peca]) => !sai(peca)));
  const fora = todas.map(([peca]) => peca).filter(sai);
  const semDono = (bola: Bola) => typeof bola === "string" && sai(bola);
  const herdeiro = (Object.keys(pecas) as Peca[])[0];
  if (herdeiro === undefined) return desenho;

  let bola = semDono(desenho.inicio.bola) ? herdeiro : desenho.inicio.bola;
  const inicio = { pecas, bola };
  const passos = desenho.passos.map((passo): Passo => {
    // Quem saiu não recebe: a bola fica com quem estava.
    bola = semDono(passo.bola) ? bola : passo.bola;
    const { bloqueio, ...resto } = semMovimentoDe(passo, ...fora);
    const bloqueia = bloqueio && !fora.some(ehAdversario);
    return { ...resto, bola, ...(bloqueia && { bloqueio }) };
  });
  return { ...desenho, inicio, passos };
}
