import { guardar, ler } from "./memoria";
import { PREFIXOS_DAS_MARCAS } from "./marcas";
import { CHAVE_DA_POSICAO } from "./posicaoEscolhida";
import { acharChaves } from "./registros";
import { PREFIXO_DAS_TATICAS } from "./taticas";
import { PREFIXO_DOS_TREINOS } from "./treinos";

const CHAVE = "prancheta:tutorial";
const ID = "tutorial-na-abertura";
/** O cartão da lista, para o que roda antes do app o achar. */
export const ID_DO_CARTAO = "cartao-do-tutorial";

const PARTES = ["assistir", "treinar", "criar"] as const;
export type ParteDoTutorial = (typeof PARTES)[number];
/** "novo" ainda não viu o app; numa parte, saiu no meio dela; "fora", já fez, dispensou ou não precisa. */
export type Tutorial = "novo" | ParteDoTutorial | "fora";

/** Quem tem uma destas chaves já usa o app: criou, marcou, montou um treino ou disse a posição. */
const USOS = [
  PREFIXO_DAS_TATICAS,
  ...PREFIXOS_DAS_MARCAS,
  PREFIXO_DOS_TREINOS,
  CHAVE_DA_POSICAO,
] as const;

/** O que o aparelho não guardou: com o armazenamento bloqueado, o cartão dispensado não volta nesta visita. */
let marcado: string | null = null;
let agora: Tutorial | "lendo" = "lendo";
/** Só a última leitura vale: uma que começou antes de marcar traria o que já mudou. */
let vez = 0;
const ouvintes = new Set<() => void>();

function mudar(novo: Tutorial) {
  agora = novo;
  ouvintes.forEach((avisar) => avisar());
}

export function ouvirTutorial(avisar: () => void): () => void {
  ouvintes.add(avisar);
  return () => void ouvintes.delete(avisar);
}

export const verTutorial = () => agora;

export async function lerTutorial(): Promise<Tutorial> {
  const minha = ++vez;
  const guardado = (await ler(CHAVE)) ?? marcado;
  const lido = guardado === null ? await conferirUso() : interpretar(guardado);
  if (minha === vez) mudar(lido);
  return lido;
}

/** Não conseguir gravar não interrompe nada: vale até a página ser recarregada. */
export function marcarTutorial(marca: ParteDoTutorial | "feito" | "dispensado"): void {
  vez++;
  marcado = marca;
  mudar(interpretar(marca));
  void guardar(CHAVE, marca).then((guardou) => {
    if (guardou && marcado === marca) marcado = null;
  });
}

const interpretar = (guardado: string): Tutorial =>
  PARTES.find((parte) => parte === guardado) ?? "fora";

async function conferirUso(): Promise<Tutorial> {
  try {
    const chaves = await acharChaves("prancheta:");
    return chaves.some((chave) => USOS.some((uso) => chave.startsWith(uso))) ? "fora" : "novo";
  } catch {
    return "novo";
  }
}

/**
 * A página exportada já vem com o cartão de quem chega pela primeira vez. Isto roda no `<head>`, antes do
 * primeiro desenho: para quem não é, tira o cartão; para quem parou no meio, guarda o lugar dele, que é do
 * mesmo tamanho, até o app dizer onde.
 */
export const PREPARAR_O_TUTORIAL = `(function () {
  try {
    var guardado = localStorage.getItem(${JSON.stringify(CHAVE)});
    var usos = ${JSON.stringify(USOS)};
    var usa = Object.keys(localStorage).some(function (chave) {
      return usos.some(function (uso) { return chave.indexOf(uso) === 0; });
    });
    var parou = ${JSON.stringify(PARTES)}.indexOf(guardado) >= 0;
    if (guardado === null && !usa) return;
    var estilo = document.createElement("style");
    estilo.id = ${JSON.stringify(ID)};
    estilo.textContent = ${JSON.stringify(`#${ID_DO_CARTAO}`)} +
      (parou ? "{visibility:hidden}" : "{display:none!important}");
    document.head.appendChild(estilo);
  } catch (_) {}
})();`;

/** Depois de ler o aparelho, a lista sabe sozinha o que mostrar. */
export function mostrarOCartaoDoTutorial() {
  if (typeof document !== "undefined") document.getElementById(ID)?.remove();
}
