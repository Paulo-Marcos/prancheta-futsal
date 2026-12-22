import { usePainelLateral } from "@/compartilhado/controles/usePainelLateral";
import { useVoltarFecha } from "@/compartilhado/gravacao/useVoltarFecha";

/** O painel de Opções de uma tela. Voltar, no navegador, fecha primeiro o painel. */
export function usePainelDeOpcoes() {
  const painel = usePainelLateral();
  useVoltarFecha(painel.aberto, painel.fechar);
  return painel;
}
