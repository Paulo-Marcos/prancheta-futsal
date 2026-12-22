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

/** Leva a quem está no navegador o caminho da tela inicial. Dispensado, não volta. */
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
          <Icone nome="baixar" cor={cores.cartao} />
          <View style={estilos.texto}>
            <Texto tamanho={16} peso={700} cor={cores.cartao} style={estilos.chamada}>
              Deixe na tela inicial
            </Texto>
            <Texto tamanho={14} cor={cores.suaveNoMarinho} style={estilos.apoio}>
              Abre como os outros apps
            </Texto>
          </View>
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
    gap: 12,
    paddingVertical: 8,
    paddingLeft: 14,
    paddingRight: 4,
    borderRadius: raios.cartao,
    backgroundColor: cores.marinho,
  },
  convite: {
    flex: 1,
    minHeight: alturas.botao,
    borderRadius: raios.botao,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  texto: { flex: 1 },
  chamada: { lineHeight: 18 },
  apoio: { lineHeight: 16 },
  dispensar: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: raios.botao,
    alignItems: "center",
    justifyContent: "center",
  },
});
