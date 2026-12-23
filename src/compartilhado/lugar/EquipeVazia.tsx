import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { podeEditar } from "./lugar";

/** A equipe ainda não tem nenhuma tática, nem arquivada. */
export function EquipeVazia({ lugar }: { lugar: Lugar }) {
  if (!podeEditar(lugar)) {
    return (
      <Aviso
        icone="quadra"
        titulo="Ainda não tem tática aqui"
        texto="Quando o técnico colocar, ela aparece nesta lista."
      />
    );
  }
  const { haOQueLevar, equipe } = lugar;
  return (
    <Aviso
      icone="quadra"
      titulo="A equipe ainda não tem táticas"
      texto={
        haOQueLevar
          ? "Crie a primeira ou leve as que já estão neste celular."
          : "Crie a primeira: a equipe toda vê."
      }
    >
      <View style={estilos.botoes}>
        <Botao aoTocar={() => router.push("/criar")}>Criar tática</Botao>
        {haOQueLevar && (
          <Botao
            tipo="secundario"
            aoTocar={() => router.push({ pathname: "/levar", params: { equipe: equipe!.id } })}
          >
            Levar deste celular
          </Botao>
        )}
      </View>
    </Aviso>
  );
}

const estilos = StyleSheet.create({ botoes: { gap: 10 } });
