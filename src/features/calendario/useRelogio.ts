import { useSyncExternalStore } from "react";
import type { Agora } from "@/dominio/treino/agenda";
import { acompanharRelogio, lerRelogio } from "@/infraestrutura/aparelho/relogio";

/**
 * O dia e a hora de agora, refeitos quando o minuto vira. Nulo na página exportada: ela nasce no dia
 * da publicação, e "hoje" é o dia de quem abre.
 */
export function useRelogio(): Agora | null {
  const texto = useSyncExternalStore(acompanharRelogio, lerComoTexto, () => null);
  if (texto === null) return null;
  const [dia, hora] = texto.split(" ") as [string, string];
  return { dia, hora };
}

/** Texto igual é minuto igual: a tela só se redesenha quando ele muda. */
function lerComoTexto(): string {
  const { dia, hora } = lerRelogio();
  return `${dia} ${hora}`;
}
