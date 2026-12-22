import { useCanGoBack, usePreventRemove } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { Platform } from "react-native";

/**
 * Voltar, no navegador e no Android, fecha primeiro o que está por cima da tela. Quem chegou por um
 * link não tem tela atrás, e sai como sempre. O que devolve solta a tela, para quem segue adiante.
 */
export function useVoltarFecha(aberto: boolean, fechar: () => void) {
  const temTelaAtras = useCanGoBack();
  const segura = aberto && temTelaAtras;
  useRecarregarSemPerguntar(segura);
  return usePreventRemove(segura, fechar);
}

/**
 * `usePreventRemove` também faz o navegador perguntar antes de recarregar ou fechar a página. Com só
 * uma folha aberta não há o que perder: a pergunta não chega a ele. Chame antes de `usePreventRemove`:
 * o navegador avisa primeiro quem se inscreveu primeiro.
 */
export function useRecarregarSemPerguntar(semNadaAPerder: boolean) {
  const calar = useEffectEvent((evento: Event) => {
    if (semNadaAPerder) evento.stopImmediatePropagation();
  });
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const ouvir = (evento: Event) => calar(evento);
    window.addEventListener("beforeunload", ouvir);
    return () => window.removeEventListener("beforeunload", ouvir);
  }, []);
}
