import { useCallback, useEffect, useRef } from "react";

/** Dois toques mais próximos do que isto são um só, dado com o dedo tremido. */
export const ECO_EM_MS = 400;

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
