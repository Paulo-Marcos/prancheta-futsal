import { useState } from "react";
import { usePainelLateral } from "@/compartilhado/controles/usePainelLateral";
import { useVoltarFecha } from "@/compartilhado/gravacao/useVoltarFecha";
import type { Folha } from "./FolhaDoArquivo";

/**
 * O painel de Opções de uma tela e a folha que abre por cima dele. Voltar, no navegador, fecha primeiro
 * a folha, uma pergunta por vez, e depois o painel.
 */
export function usePainelDeOpcoes() {
  const painel = usePainelLateral();
  const [folha, setFolha] = useState<Folha | null>(null);
  // A folha é do painel: sem ele, a próxima vez que ele abrir não pode começar por ela.
  if (!painel.aberto && folha !== null) setFolha(null);
  const soltar = useVoltarFecha(painel.aberto, () => {
    if (folha === null) painel.fechar();
    else
      setFolha(
        folha.pergunta === "apagar" ? { ...folha, pergunta: "arquivar", falha: null } : null,
      );
  });
  return { ...painel, folha, mudarFolha: setFolha, soltar };
}
