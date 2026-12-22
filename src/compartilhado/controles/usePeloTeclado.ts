import { useState } from "react";

/**
 * Diz se a pessoa está no teclado, para a tela levar o foco junto quando troca o que mostra. `ouvir`
 * vai na View que envolve tudo.
 */
export function usePeloTeclado(inicial = false) {
  const [peloTeclado, setPeloTeclado] = useState(inicial);
  return {
    peloTeclado,
    largarTeclado: () => setPeloTeclado(false),
    ouvir: {
      onKeyDownCapture: () => setPeloTeclado(true),
      onStartShouldSetResponderCapture: () => {
        setPeloTeclado(false);
        return false;
      },
    },
  };
}
