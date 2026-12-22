import { type ComponentRef, type RefObject } from "react";
import { ScrollView, StyleSheet, View, type TextInput } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { mostrarQuemTemFoco } from "@/compartilhado/controles/mostrarQuemTemFoco";
import type { Volta } from "@/compartilhado/controles/Topo";
import { nomearDia, type Dia } from "@/dominio/treino/dia";
import { nomearHora } from "@/dominio/treino/hora";
import {
  duracaoDe,
  mudarComeco,
  terminaNoDiaSeguinte,
  type Falta,
  type Treino,
} from "@/dominio/treino/treino";
import { LIMITES_DO_TREINO } from "@/dominio/treino/limites";
import type { Folha } from "./etapas";
import { CampoQueAbre } from "./CampoQueAbre";
import { EscolhaDeDia } from "./EscolhaDeDia";
import { EscolhaDeHora } from "./EscolhaDeHora";
import { BotaoDoTopo, Quadro } from "./Quadro";

type Campo = RefObject<ComponentRef<typeof TextInput> | null>;

type Props = {
  treino: Treino;
  novo: boolean;
  hoje: Dia;
  /** Os outros já marcados. */
  treinos: readonly Treino[];
  /** Vazias até a pessoa tentar seguir. */
  faltas: Falta | null;
  campoDoFoco: Campo;
  campoDoLocal: Campo;
  volta: Volta;
  /** Voltou do roteiro: quem está no teclado continua de onde saiu. */
  comFoco: boolean;
  folha: Folha;
  aoMudarFolha: (folha: Folha) => void;
  aoMudar: (treino: Treino) => void;
  /** O servidor ainda não respondeu. */
  salvando: boolean;
  aoSalvar: () => void;
  aoSeguir: () => void;
};

export function EtapaDosDados(props: Props) {
  const { treino, novo, hoje, treinos, faltas, campoDoFoco, campoDoLocal, volta, comFoco } = props;
  const { folha, aoMudarFolha: setFolha, aoMudar, salvando, aoSalvar, aoSeguir } = props;
  const fechar = () => setFolha(null);
  const viraODia = terminaNoDiaSeguinte(treino);

  return (
    <Quadro
      titulo={novo ? "Marcar treino" : "Editar treino"}
      volta={volta}
      acao={
        !novo && (
          <BotaoDoTopo aoTocar={aoSalvar}>{salvando ? "Salvando…" : "Salvar treino"}</BotaoDoTopo>
        )
      }
      rodape={
        <Botao aoTocar={aoSeguir} comFoco={comFoco}>
          Montar o roteiro
        </Botao>
      }
    >
      <ScrollView
        testID="dados-do-treino"
        onLayout={mostrarQuemTemFoco}
        contentContainerStyle={estilos.campos}
        keyboardShouldPersistTaps="handled"
      >
        <CampoDeTexto
          ref={campoDoFoco}
          rotulo="Foco do treino"
          value={treino.foco}
          onChangeText={(foco) => aoMudar({ ...treino, foco })}
          maxLength={LIMITES_DO_TREINO.foco}
          erro={faltas?.foco}
        />
        <CampoQueAbre
          rotulo="Dia"
          valor={nomearDia(treino.dia, hoje)}
          icone="calendario"
          aoTocar={() => setFolha("dia")}
        />
        <View style={estilos.horas}>
          <CampoQueAbre
            rotulo="Começa"
            valor={nomearHora(treino.comeca)}
            icone="relogio"
            aoTocar={() => setFolha("comeca")}
          />
          <CampoQueAbre
            rotulo={viraODia ? "Termina (dia seguinte)" : "Termina"}
            valor={nomearHora(treino.termina)}
            icone="relogio"
            erro={faltas?.termina}
            aoTocar={() => setFolha("termina")}
          />
        </View>
        <CampoDeTexto
          ref={campoDoLocal}
          rotulo="Local"
          value={treino.local}
          onChangeText={(local) => aoMudar({ ...treino, local })}
          maxLength={LIMITES_DO_TREINO.local}
          erro={faltas?.local}
        />
        <CampoDeTexto
          rotulo="Objetivo (opcional)"
          value={treino.objetivo ?? ""}
          onChangeText={(objetivo) => aoMudar({ ...treino, objetivo: objetivo || undefined })}
          alto={72}
          maxLength={LIMITES_DO_TREINO.objetivo}
        />
      </ScrollView>
      {folha === "dia" && (
        <EscolhaDeDia
          dia={treino.dia}
          hoje={hoje}
          treinos={treinos}
          aoEscolher={(dia) => {
            aoMudar({ ...treino, dia });
            fechar();
          }}
          aoFechar={fechar}
        />
      )}
      {folha === "comeca" && (
        <EscolhaDeHora
          titulo="Começa"
          apoio={dizerPeriodo(treino)}
          hora={treino.comeca}
          aoEscolher={(comeca) => aoMudar(mudarComeco(treino, comeca))}
          aoFechar={fechar}
        />
      )}
      {folha === "termina" && (
        <EscolhaDeHora
          titulo="Termina"
          apoio={dizerPeriodo(treino)}
          hora={treino.termina}
          aoEscolher={(termina) => aoMudar({ ...treino, termina })}
          aoFechar={fechar}
        />
      )}
    </Quadro>
  );
}

/** "20h às 21h30 · 90 min", para ver no que deu sem fechar a folha. */
function dizerPeriodo(treino: Treino): string {
  const seguinte = terminaNoDiaSeguinte(treino) ? " do dia seguinte" : "";
  return `${nomearHora(treino.comeca)} às ${nomearHora(treino.termina)}${seguinte} · ${duracaoDe(treino)} min`;
}

const estilos = StyleSheet.create({
  campos: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 4, gap: 12 },
  horas: { flexDirection: "row", gap: 12 },
});
