import { StyleSheet, View } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { BotaoDoGoogle } from "./BotaoDoGoogle";
import { fraseDaEntrada } from "./frases";
import { Pagina } from "./Pagina";
import { useEntrar } from "./useEntrar";

/** Já entrou um dia neste aparelho, e a entrada não vale mais. */
export function EntreDeNovo() {
  const { abrindo, falha, entrar } = useEntrar("/equipe", null);
  return (
    <Pagina>
      <View style={estilos.corpo}>
        <Aviso
          icone="gente"
          titulo="Entre de novo"
          texto="Faz tempo que você não abre a equipe neste celular."
        >
          <BotaoDoGoogle abrindo={abrindo} aoTocar={entrar} />
        </Aviso>
        {falha && <Alerta {...fraseDaEntrada(falha)} />}
      </View>
    </Pagina>
  );
}

const estilos = StyleSheet.create({ corpo: { paddingHorizontal: 20, paddingTop: 6, gap: 16 } });
