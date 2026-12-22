import { usePreventRemove } from "expo-router";
import { useState } from "react";

/**
 * Segura a saída da tela enquanto há o que perder: a seta do topo, o voltar do navegador e do
 * Android e, no navegador, fechar ou recarregar a página.
 */
export function useSaidaProtegida(temMudanca: boolean) {
  const [liberada, setLiberada] = useState(false);
  const [saidaPedida, setSaidaPedida] = useState<(() => void) | null>(null);
  const soltar = usePreventRemove(temMudanca && !liberada, ({ repeat }) =>
    setSaidaPedida(() => repeat),
  );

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
