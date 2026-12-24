import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import {
  lerTutorial,
  mostrarOCartaoDoTutorial,
  ouvirTutorial,
  verTutorial,
} from "@/infraestrutura/aparelho/tutorial";

/** Em que pé a pessoa está no tutorial, relido quando a lista volta a aparecer. */
export function useTutorial() {
  const tutorial = useSyncExternalStore(ouvirTutorial, verTutorial, () => "lendo" as const);
  useFocusEffect(useCallback(() => void lerTutorial(), []));
  useEffect(() => {
    if (tutorial !== "lendo") mostrarOCartaoDoTutorial();
  }, [tutorial]);
  return tutorial;
}
