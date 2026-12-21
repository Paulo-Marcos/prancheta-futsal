import { useRef } from "react";

/** Dois toques mais próximos do que isto são um só, dado com o dedo tremido. */
const ECO_EM_MS = 400;

/**
 * Quando o painel muda, os botões novos nascem onde estavam os antigos. Sem isto, o segundo toque
 * de um toque duplo aciona um botão que a pessoa nem viu.
 */
export function useEcoDoToque() {
  const mudouEm = useRef(-Infinity);
  return {
    marcarMudanca: () => {
      mudouEm.current = Date.now();
    },
    ehEco: () => Date.now() - mudouEm.current < ECO_EM_MS,
  };
}
