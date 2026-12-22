import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Gaveta, LinhaDaGaveta } from "@/compartilhado/controles/Gaveta";
import { Icone } from "@/compartilhado/controles/Icone";
import { cores, raios } from "@/compartilhado/tema/tema";
import { AbrirLink } from "./AbrirLink";

/** O mais da lista e as duas maneiras de uma tática entrar nela. */
export function NovaTatica() {
  const [folha, setFolha] = useState<"escolher" | "colar" | null>(null);
  const fechar = () => setFolha(null);

  function criar() {
    fechar();
    router.push("/criar");
  }

  return (
    <>
      <Pressable
        role="button"
        aria-label="Criar tática"
        onPress={() => setFolha("escolher")}
        style={estilos.mais}
      >
        <Icone nome="mais" cor={cores.cartao} espessura={2.4} />
      </Pressable>
      {folha === "escolher" && (
        <Gaveta titulo="Nova tática" comFechar aoFechar={fechar}>
          <View>
            <LinhaDaGaveta
              icone="mais"
              nome="Criar na quadra"
              apoio="Começa de uma formação ou de uma pronta"
              aoTocar={criar}
            />
            <LinhaDaGaveta
              icone="elo"
              nome="Abrir link recebido"
              apoio="Cole a tática que alguém enviou"
              aoTocar={() => setFolha("colar")}
            />
          </View>
        </Gaveta>
      )}
      {folha === "colar" && <AbrirLink aoFechar={fechar} />}
    </>
  );
}

const estilos = StyleSheet.create({
  mais: {
    width: 48,
    height: 48,
    borderRadius: raios.botao,
    backgroundColor: cores.azul,
    alignItems: "center",
    justifyContent: "center",
  },
});
