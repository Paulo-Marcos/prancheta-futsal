import type { Papel } from "./papeis";

/** Endereço da tela do convite. O código vem depois de `#`, que o navegador não manda ao site. */
export const CAMINHO_DO_CONVITE = "/convite";

export type PapelDoConvite = Exclude<Papel, "dono">;

export const VALIDADES = [1, 7, 30] as const;
export type Validade = (typeof VALIDADES)[number];

export type Convite = {
  codigo: string;
  papel: PapelDoConvite;
  /** Em ISO, como o banco recebeu: é por ele que o convite se cancela. */
  expiraEm: string;
};

/** O que se vê antes de entrar. */
export type ConviteVisto = {
  /** Nulo quando quem chamou excluiu a conta. */
  convidou: string | null;
  equipe: string;
  /** Nulo enquanto o banco não o diz: a tela então não promete papel nenhum. */
  papel: PapelDoConvite | null;
};

/** O código que o banco sorteia: 64 algarismos hexadecimais, e nada mais. */
const CODIGO = /^[0-9a-f]{64}$/;

/** Lê o que veio depois de `#`. Nulo se não é um código: um link pode ter chegado cortado. */
export function lerCodigoDoConvite(texto: string): string | null {
  return CODIGO.test(texto) ? texto : null;
}

/** Há aplicativo que troca o `#` do link por `%23`: aí o código chega no caminho. */
export function acharConviteNoCaminho(caminho: string): string | null {
  const [antes, codigo = ""] = decodificar(caminho).split("#");
  return antes?.endsWith(CAMINHO_DO_CONVITE) ? lerCodigoDoConvite(codigo) : null;
}

export const escreverLinkDoConvite = (codigo: string) => `${CAMINHO_DO_CONVITE}#${codigo}` as const;

/** Quanto o relógio do celular pode estar adiantado sem o banco recusar os 30 dias. */
const FOLGA_EM_MS = 5 * 60_000;
const DIA_EM_MS = 24 * 60 * 60_000;

/** Até quando vale um convite criado agora. O limite de 30 dias conta pelo relógio do banco. */
export function calcularVencimento(agora: number, dias: Validade): string {
  return new Date(agora + dias * DIA_EM_MS - FOLGA_EM_MS).toISOString();
}

function decodificar(caminho: string): string {
  try {
    return decodeURIComponent(caminho);
  } catch {
    return "";
  }
}
