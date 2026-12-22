import type { ComponentRef } from "react";
import { Platform, type View } from "react-native";

/**
 * O botão que chegou ao limite: não age mais, e continua com o foco. Com `disabled`, o navegador solta
 * o foco, e quem está no teclado sai da folha sem perceber.
 */
export function pararNaPonta(naPonta: boolean, aoTocar: () => void) {
  return {
    "aria-disabled": naPonta,
    onPress: () => {
      if (!naPonta) aoTocar();
    },
    // No navegador, o Pressable troca o `aria-disabled` pelo `disabled`: aqui ele vai direto.
    ref: (botao: ComponentRef<typeof View> | null) => {
      if (Platform.OS !== "web") return;
      (botao as unknown as Element | null)?.setAttribute("aria-disabled", String(naPonta));
    },
  };
}
