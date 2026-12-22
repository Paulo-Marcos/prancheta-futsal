import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";

type Props = {
  tatica: Tatica;
  /** Só quem pode mudar a tática recebe o convite para montá-la. */
  editavel: boolean;
};

/** Só existe a posição inicial: não há o que passar, há o que montar. */
export function SemPassos({ tatica: { id, variantes }, editavel }: Props) {
  return (
    <>
      <View>
        <Texto role="heading" aria-level={2} tamanho={18} peso={800}>
          {`Esta ${variantes.length === 1 ? "tática" : "variante"} ainda não tem passos`}
        </Texto>
        {editavel && (
          <Texto cor={cores.suave} style={estilos.texto}>
            Abra na quadra para montar a movimentação.
          </Texto>
        )}
      </View>
      {editavel && (
        <Botao aoTocar={() => router.push(`/tatica/${id}/editar`)}>Editar na quadra</Botao>
      )}
    </>
  );
}

const estilos = StyleSheet.create({ texto: { marginTop: 2 } });
