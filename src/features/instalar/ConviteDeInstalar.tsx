import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import {
  cabeConvidarParaInstalar,
  dispensarConviteDeInstalar,
} from "@/infraestrutura/aparelho/conviteDeInstalar";

/**
 * Leva a quem está no navegador o caminho da tela inicial. Dispensado, não volta. É uma linha só,
 * para não empurrar as táticas para fora da tela.
 */
export function ConviteDeInstalar() {
  const [cabe, setCabe] = useState(false);

  useEffect(() => {
    let ativo = true;
    void cabeConvidarParaInstalar().then((resposta) => {
      if (ativo) setCabe(resposta);
    });
    return () => {
      ativo = false;
    };
  }, []);

  function dispensar() {
    setCabe(false);
    void dispensarConviteDeInstalar();
  }

  if (!cabe) return null;
  return (
    <View role="complementary" aria-label="Instalar o app" style={estilos.cartao}>
      <Link href="/instalar" asChild>
        <Pressable style={estilos.convite}>
          <Icone nome="baixar" cor={cores.cartao} tamanho={20} />
          <Texto peso={700} cor={cores.cartao}>
            Deixe na tela inicial
          </Texto>
        </Pressable>
      </Link>
      <Pressable role="button" aria-label="Dispensar" onPress={dispensar} style={estilos.dispensar}>
        <Icone nome="fechar" cor={cores.cartao} tamanho={20} espessura={2.2} />
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 14,
    borderRadius: raios.cartao,
    backgroundColor: cores.marinho,
  },
  convite: {
    flex: 1,
    minHeight: alturas.toque,
    borderRadius: raios.botao,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  dispensar: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: raios.botao,
    alignItems: "center",
    justifyContent: "center",
  },
});
