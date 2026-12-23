import type { Agora } from "@/dominio/treino/agenda";
import { montarHora } from "@/dominio/treino/hora";

/** De quanto em quanto tempo a tela confere se o minuto, ou o dia, já é outro. */
const CONFERIR_EM_MS = 15_000;

/** O que marca o relógio do aparelho, que é o do ginásio de quem está nele, agora ou em outra hora. */
export function lerRelogio(agora = new Date()): Agora {
  const dia = [agora.getFullYear(), agora.getMonth() + 1, agora.getDate()]
    .map((parte, i) => String(parte).padStart(i === 0 ? 4 : 2, "0"))
    .join("-");
  return { dia, hora: montarHora(agora.getHours(), agora.getMinutes()) };
}

/** Chama de tempo em tempo, até quem assinou dispensar. */
export function acompanharRelogio(aoConferir: () => void): () => void {
  const volta = setInterval(aoConferir, CONFERIR_EM_MS);
  return () => clearInterval(volta);
}
