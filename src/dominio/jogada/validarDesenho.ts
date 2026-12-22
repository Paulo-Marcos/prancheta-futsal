import { PARTES, QUADRA, RECORTES, type Parte, type Ponto } from "../quadra/medidas";
import { PECAS, VERSAO_DO_DESENHO, ehPosicao, type Bola, type Desenho, type Peca } from "./jogada";

/** Gol e cobrança ficam um pouco fora das linhas. */
const MARGEM = 1.5;
export const MAXIMO_DE_PASSOS = 30;

/**
 * Confere um desenho vindo de fora (banco, cache, cópia) antes de confiar nele.
 * Devolve os problemas em linguagem de quem usa; lista vazia é desenho válido.
 */
export function problemasDoDesenho(valor: unknown): string[] {
  if (!ehObjeto(valor)) return ["O desenho não é um objeto."];
  if (valor.versao !== VERSAO_DO_DESENHO) {
    return [`Versão de desenho desconhecida: ${String(valor.versao)}.`];
  }
  const { inicio, parte = "ataque" } = valor;
  if (!ehParte(parte)) return [`Parte da quadra desconhecida: ${String(parte)}.`];
  if (!ehObjeto(inicio) || !ehObjeto(inicio.pecas) || !Array.isArray(valor.passos)) {
    return ["O desenho precisa de início e passos."];
  }

  const problemas: string[] = [];
  const emQuadra = new Set(Object.keys(inicio.pecas));
  for (const [peca, ponto] of Object.entries(inicio.pecas)) {
    if (!ehPeca(peca)) problemas.push(`Peça desconhecida: ${peca}.`);
    if (!ehPonto(ponto)) problemas.push(`${peca} começa fora da quadra.`);
  }
  if (!ehBola(inicio.bola, emQuadra)) problemas.push("A bola começa sem dono válido.");
  if (valor.passos.length > MAXIMO_DE_PASSOS) {
    problemas.push(`A jogada passa de ${MAXIMO_DE_PASSOS} passos.`);
  }
  valor.passos.forEach((passo, indice) => {
    problemas.push(...problemasDoPasso(passo, indice + 1, emQuadra));
  });
  if (problemas.length === 0 && saiDaParte(valor as Desenho, parte)) {
    problemas.push("Há peça ou bola fora da parte da quadra.");
  }
  return problemas;
}

/** Só a defesa precisa da conta: o ataque de antes aceitava a quadra toda, e assim continua. */
function saiDaParte({ inicio, passos }: Desenho, parte: Parte): boolean {
  if (parte !== "defesa") return false;
  const [de] = RECORTES.defesa.linhas;
  const bolas = [inicio.bola, ...passos.map(({ bola }) => bola)].filter(
    (b) => typeof b !== "string",
  );
  const corridas = passos.flatMap(({ movimentos }) => Object.values(movimentos));
  const pontos = [
    ...Object.values(inicio.pecas),
    ...bolas,
    ...corridas.flatMap(({ ate, via }) => (via ? [ate, via] : [ate])),
  ];
  return pontos.some(([, y]) => y < de - MARGEM);
}

function problemasDoPasso(passo: unknown, numero: number, emQuadra: Set<string>): string[] {
  const onde = `Passo ${numero}`;
  if (!ehObjeto(passo) || !ehObjeto(passo.movimentos) || typeof passo.texto !== "string") {
    return [`${onde}: formato inválido.`];
  }
  const problemas: string[] = [];
  for (const [peca, movimento] of Object.entries(passo.movimentos)) {
    if (!emQuadra.has(peca)) problemas.push(`${onde}: ${peca} se move sem estar em quadra.`);
    const valido =
      ehObjeto(movimento) &&
      ehPonto(movimento.ate) &&
      (movimento.via === undefined || ehPonto(movimento.via));
    if (!valido) problemas.push(`${onde}: ${peca} vai para fora da quadra.`);
  }
  if (!ehBola(passo.bola, emQuadra)) problemas.push(`${onde}: a bola fica sem dono válido.`);
  const { bloqueio } = passo;
  if (
    bloqueio !== undefined &&
    !(typeof bloqueio === "string" && ehPosicao(bloqueio) && emQuadra.has(bloqueio))
  ) {
    problemas.push(`${onde}: o bloqueio é de quem não está em quadra.`);
  }
  return problemas;
}

/** Lê um desenho de fora ou falha dizendo por quê. */
export function lerDesenho(valor: unknown): Desenho {
  const problemas = problemasDoDesenho(valor);
  if (problemas.length > 0) throw new Error(problemas.join(" "));
  return valor as Desenho;
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function ehParte(valor: unknown): valor is Parte {
  return (PARTES as readonly unknown[]).includes(valor);
}

function ehPeca(valor: string): valor is Peca {
  return (PECAS as readonly string[]).includes(valor);
}

function ehPonto(valor: unknown): valor is Ponto {
  if (!Array.isArray(valor) || valor.length !== 2) return false;
  const [x, y] = valor;
  return dentro(x, QUADRA.largura) && dentro(y, QUADRA.comprimento);
}

function dentro(valor: unknown, limite: number): boolean {
  return (
    typeof valor === "number" &&
    Number.isFinite(valor) &&
    valor >= -MARGEM &&
    valor <= limite + MARGEM
  );
}

function ehBola(valor: unknown, emQuadra: Set<string>): valor is Bola {
  return typeof valor === "string" ? emQuadra.has(valor) : ehPonto(valor);
}
