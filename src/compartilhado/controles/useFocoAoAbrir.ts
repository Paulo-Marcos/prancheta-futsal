import { useEffect, useState, type RefObject } from "react";

/** Dá o foco ao que acabou de nascer. Vale só ao nascer: depois, o foco é de quem usa o teclado. */
export function useFocoAoAbrir(alvo: RefObject<{ focus: () => void } | null>, pedido: boolean) {
  const [focar] = useState(pedido);
  useEffect(() => {
    if (focar) alvo.current?.focus();
  }, [alvo, focar]);
}
