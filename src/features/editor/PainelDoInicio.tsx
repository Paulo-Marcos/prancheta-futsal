import { View } from "react-native";
import { Interruptor } from "@/compartilhado/controles/Interruptor";
import {
  alternarGoleiro,
  alternarMarcadores,
  temGoleiro,
  temMarcadores,
} from "@/dominio/jogada/formacoes";
import { parteDe, type Desenho } from "@/dominio/jogada/jogada";
import { Explicacao } from "./Explicacao";
import { comMaiuscula, nomeDosAdversarios } from "./nomes";

type Props = {
  desenho: Desenho;
  aviso: string | null;
  aoMudar: (como: (desenho: Desenho) => Desenho) => void;
};

/** De onde todos saem, e quem está em quadra. */
export function PainelDoInicio({ desenho, aviso, aoMudar }: Props) {
  return (
    <>
      <Explicacao
        titulo="Monte a posição inicial"
        texto={aviso ?? "Arraste as peças. Toque em uma para dar a bola."}
      />
      <View>
        <Interruptor
          nome={comMaiuscula(nomeDosAdversarios(parteDe(desenho)))}
          ligado={temMarcadores(desenho)}
          aoTocar={() => aoMudar(alternarMarcadores)}
        />
        <Interruptor
          nome="Nosso goleiro"
          ligado={temGoleiro(desenho)}
          aoTocar={() => aoMudar(alternarGoleiro)}
        />
      </View>
    </>
  );
}
