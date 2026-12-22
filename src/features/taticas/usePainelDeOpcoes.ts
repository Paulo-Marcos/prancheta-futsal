import { router, usePreventRemove } from "expo-router";
import { usePainelLateral } from "@/compartilhado/controles/usePainelLateral";

/** O painel de Opções de uma tela. Voltar, no navegador, fecha primeiro o painel. */
export function usePainelDeOpcoes() {
  const painel = usePainelLateral();
  // Quem chegou por um link não tem tela atrás: sai, como sempre.
  usePreventRemove(painel.aberto && router.canGoBack(), painel.fechar);
  return painel;
}
