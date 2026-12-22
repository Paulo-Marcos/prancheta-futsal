import { useCallback, useEffect, useRef, useState } from "react";

/** Dois toques mais próximos do que isto são um só, dado com o dedo tremido. */
export const ECO_EM_MS = 400;

/** Para quem sai da tela: até lá, o segundo toque ainda cai nesta, que sabe não ouvir. */
export const esperarOEco = () => new Promise<void>((passou) => setTimeout(passou, ECO_EM_MS));

/**
 * Quando o painel muda, os botões novos nascem onde estavam os antigos. Sem isto, o segundo toque
 * de um toque duplo aciona um botão que a pessoa nem viu. `acabouDeMudar` marca a hora em que vira
 * verdadeiro: na tela que inteira nasceu de um toque, ou no que muda sozinho debaixo do dedo.
 */
export function useEcoDoToque(acabouDeMudar = false) {
  const mudouEm = useRef(-Infinity);
  const marcarMudanca = useCallback(() => {
    mudouEm.current = Date.now();
  }, []);
  useEffect(() => {
    if (acabouDeMudar) marcarMudanca();
  }, [acabouDeMudar, marcarMudanca]);
  return {
    marcarMudanca,
    ehEco: () => Date.now() - mudouEm.current < ECO_EM_MS,
  };
}

/**
 * O mesmo cuidado para uma parte inteira da tela, com botões e links que não são de quem a muda.
 * Enquanto está surda, ela não recebe toque.
 */
export function useSurdez() {
  const [surda, setSurda] = useState(false);
  useEffect(() => {
    if (!surda) return;
    const prazo = setTimeout(() => setSurda(false), ECO_EM_MS);
    return () => clearTimeout(prazo);
  }, [surda]);
  return { surda, ensurdecer: () => setSurda(true) };
}
