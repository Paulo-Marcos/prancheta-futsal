import {
  dentroDaQuadra,
  distancia,
  misturar,
  QUADRA,
  RECORTES,
  type Parte,
  type Ponto,
} from "../quadra/medidas";
import { semMovimentoDe } from "./edicao";
import {
  ehAdversario,
  parteDe,
  POSICOES,
  VERSAO_DO_DESENHO,
  type Bola,
  type Desenho,
  type Passo,
  type Peca,
} from "./jogada";
import { LARGADAS, type Formacao } from "./largadas";

export { FORMACOES, FORMACOES_DA_PARTE, type Formacao } from "./largadas";

/** Posição de largada. No ataque é só a equipe: os marcadores entram à parte, porque são opcionais. */
export function desenharFormacao(formacao: Formacao, parte: Parte = "ataque"): Desenho {
  const inicio = LARGADAS[parte][formacao];
  if (!inicio) throw new Error(`Não há ${formacao} para esta parte da quadra: ${parte}.`);
  // O desenho de ataque fica como sempre foi, sem dizer a parte.
  return {
    versao: VERSAO_DO_DESENHO,
    ...(parte !== "ataque" && { parte }),
    inicio,
    passos: [],
  };
}

/** O desenho com que uma tática nova abre: a largada com os adversários em quadra. */
export function comecarDesenho(formacao: Formacao, parte: Parte = "ataque"): Desenho {
  const desenho = desenharFormacao(formacao, parte);
  return temMarcadores(desenho) ? desenho : alternarMarcadores(desenho);
}

export function temMarcadores({ inicio }: Desenho): boolean {
  return (Object.keys(inicio.pecas) as Peca[]).some(ehAdversario);
}

export function temGoleiro({ inicio }: Desenho): boolean {
  return inicio.pecas.G !== undefined;
}

/** Quatro adversários, um para cada atleta, e o goleiro deles quando o gol aparece. */
export function alternarMarcadores(desenho: Desenho): Desenho {
  if (temMarcadores(desenho)) return tirar(desenho, ehAdversario);
  const parte = parteDe(desenho);
  let novo = parte === "defesa" ? desenho : colocar(desenho, "GA", [10, 0.8]);
  POSICOES.forEach((posicao, i) => {
    const atleta = desenho.inicio.pecas[posicao];
    if (atleta) novo = colocar(novo, `X${i + 1}` as Peca, lugarDoMarcador(atleta, parte));
  });
  return novo;
}

export function alternarGoleiro(desenho: Desenho): Desenho {
  return temGoleiro(desenho)
    ? tirar(desenho, (peca) => peca === "G")
    : colocar(desenho, "G", lugarDoGoleiro(parteDe(desenho)));
}

/** No ataque ele joga adiantado, na linha do meio; onde o nosso gol aparece, fica nele. */
function lugarDoGoleiro(parte: Parte): Ponto {
  return parte === "ataque" ? [10, QUADRA.meioCampo] : [10, QUADRA.comprimento - 1.4];
}

const GOL: Ponto = [10, 0];
const NOSSO_GOL: Ponto = [10, QUADRA.comprimento];
/** Perto do gol, o marcador fica atrás de quem ele marca, tirando o passe. */
const PERTO_DO_GOL = 8;
/** Na quadra inteira, longe do gol, a marcação não se afasta mais do que isto. */
const LONGE_DO_GOL = 4;
/** Quem ataca começa a esta distância de quem o marca. */
const FRENTE_DO_ATACANTE = 3.5;

/** Entre o atleta e o gol que ele ataca. Na defesa é o contrário: quem marca é o atleta. */
function lugarDoMarcador(atleta: Ponto, parte: Parte): Ponto {
  if (parte === "defesa") {
    return misturar(atleta, NOSSO_GOL, -FRENTE_DO_ATACANTE / (distancia(atleta, NOSSO_GOL) || 1));
  }
  const metros = distancia(atleta, GOL);
  if (metros < PERTO_DO_GOL) return misturar(atleta, GOL, -1.9 / metros);
  return misturar(atleta, GOL, parte === "ataque" ? 0.27 : Math.min(0.27, LONGE_DO_GOL / metros));
}

function colocar(desenho: Desenho, peca: Peca, ponto: Ponto): Desenho {
  const { inicio } = desenho;
  const lugar = lugarLivre(ponto, Object.values(inicio.pecas), parteDe(desenho));
  return { ...desenho, inicio: { ...inicio, pecas: { ...inicio.pecas, [peca]: lugar } } };
}

/** Mais perto do que isto, uma peça tapa a letra da outra. Cresce com a peça. */
const ESPACO_EM_METROS = 1.8;

/** O lugar pedido ou, se já tem gente, o mais perto em volta. */
function lugarLivre(pedido: Ponto, ocupados: Ponto[], parte: Parte): Ponto {
  const espaco = ESPACO_EM_METROS * RECORTES[parte].escala;
  for (let raio = 0; raio <= QUADRA.meioCampo; raio += 0.5) {
    for (let volta = 0; volta < 16; volta++) {
      const angulo = (volta * Math.PI) / 8;
      const aoLado: Ponto = [
        pedido[0] + raio * Math.cos(angulo),
        pedido[1] + raio * Math.sin(angulo),
      ];
      const lugar = dentroDaQuadra(aoLado, parte);
      if (ocupados.every((outro) => distancia(outro, lugar) >= espaco)) return lugar;
    }
  }
  return dentroDaQuadra(pedido, parte);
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
