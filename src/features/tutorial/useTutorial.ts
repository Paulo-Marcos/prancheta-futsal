import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import {
  lerTutorial,
  mostrarOCartaoDoTutorial,
  ouvirTutorial,
  verTutorial,
} from "@/infraestrutura/aparelho/tutorial";

/** Relê quando a lista, a aba do navegador ou o app volta a aparecer: outra aba pode tê-lo mudado. */
function acompanhar() {
  void lerTutorial();
  const volta = AppState.addEventListener("change", (estado) => {
    if (estado === "active") void lerTutorial();
  });
  return () => volta.remove();
}

/** Em que pé a pessoa está no tutorial. */
export function useTutorial() {
  const tutorial = useSyncExternalStore(ouvirTutorial, verTutorial, () => "lendo" as const);
  useFocusEffect(useCallback(() => acompanhar(), []));
  useEffect(() => {
    if (tutorial !== "lendo") mostrarOCartaoDoTutorial();
  }, [tutorial]);
  return tutorial;
}
