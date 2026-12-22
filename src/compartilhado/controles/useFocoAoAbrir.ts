import { useEffect, useState, type ComponentRef, type RefObject } from "react";
import type { View } from "react-native";

/** Dá o foco ao que acabou de nascer. Vale só ao nascer: depois, o foco é de quem usa o teclado. */
export function useFocoAoAbrir(alvo: RefObject<ComponentRef<typeof View> | null>, pedido: boolean) {
  const [focar] = useState(pedido);
  useEffect(() => {
    if (focar) alvo.current?.focus();
  }, [alvo, focar]);
}
