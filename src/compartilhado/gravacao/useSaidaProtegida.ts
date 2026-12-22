import { useCanGoBack, usePreventRemove } from "expo-router";
import { useState } from "react";
import { useRecarregarSemPerguntar } from "./useVoltarFecha";

/**
 * Segura a saída da tela enquanto há o que perder: a seta do topo, o voltar do navegador e do
 * Android e, no navegador, fechar ou recarregar a página.
 *
 * `recuar` existe quando voltar só fecha uma etapa ou folha de dentro da tela: aí ninguém está saindo,
 * e não há o que perguntar. Quem chegou por um link não tem tela atrás, e sai como sempre.
 */
export function useSaidaProtegida(temMudanca: boolean, recuar?: () => void) {
  const [liberada, setLiberada] = useState(false);
  const [saidaPedida, setSaidaPedida] = useState<(() => void) | null>(null);
  const temTelaAtras = useCanGoBack();
  const segura = (temMudanca || (recuar !== undefined && temTelaAtras)) && !liberada;
  useRecarregarSemPerguntar(segura && !temMudanca);
  const soltar = usePreventRemove(segura, ({ repeat }) => {
    if (recuar) recuar();
    else setSaidaPedida(() => repeat);
  });

  return {
    pedindo: saidaPedida !== null,
    ficar: () => setSaidaPedida(null),
    /** Segue para onde a pessoa ia quando foi segurada. */
    sair() {
      setLiberada(true);
      setSaidaPedida(null);
      saidaPedida?.();
    },
    /** Já está salvo: quem chama pode navegar em seguida. */
    liberar() {
      setLiberada(true);
      soltar();
    },
  };
}
