import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ECO_EM_MS } from "@/compartilhado/controles/useEcoDoToque";

/**
 * O que uma folha mostra agora. Nasce sem ouvir toque: o segundo de um toque duplo em "Criar link"
 * cairia em "Cancelar este link", que aparece no lugar dele. Dê uma `key` a cada etapa.
 */
export function Etapa({ children }: { children: ReactNode }) {
  const [surda, setSurda] = useState(true);
  useEffect(() => {
    const prazo = setTimeout(() => setSurda(false), ECO_EM_MS);
    return () => clearTimeout(prazo);
  }, []);
  return (
    <View style={[estilos.etapa, { pointerEvents: surda ? "none" : "auto" }]}>{children}</View>
  );
}

const estilos = StyleSheet.create({ etapa: { gap: 16 } });
