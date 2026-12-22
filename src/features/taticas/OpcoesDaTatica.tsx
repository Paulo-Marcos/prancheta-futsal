import { router } from "expo-router";
import { View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta, LinhaDaGaveta } from "@/compartilhado/controles/Gaveta";
import type { Tatica } from "@/dominio/tatica/tatica";

type Props = { tatica: Tatica; aoFechar: () => void };

/** Só para táticas da pessoa: as de exemplo não se mudam, copiam-se. */
export function OpcoesDaTatica({ tatica: { id, nome }, aoFechar }: Props) {
  return (
    <Gaveta titulo={nome} aoFechar={aoFechar}>
      <View>
        <LinhaDaGaveta
          icone="curva"
          nome="Editar na quadra"
          apoio="Passos e variantes"
          aoTocar={() => {
            aoFechar();
            router.push(`/tatica/${id}/editar`);
          }}
        />
        <LinhaDaGaveta
          icone="linhas"
          nome="Editar detalhes"
          apoio="Nome, tipo, sistema e orientação"
          aoTocar={() => {
            aoFechar();
            router.push(`/tatica/${id}/detalhes`);
          }}
        />
      </View>
      <Botao tipo="secundario" aoTocar={aoFechar}>
        Fechar
      </Botao>
    </Gaveta>
  );
}
