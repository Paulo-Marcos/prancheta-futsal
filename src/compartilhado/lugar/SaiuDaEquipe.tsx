import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { NaoGuardou } from "@/compartilhado/controles/NaoGuardou";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import { enumerar } from "@/dominio/equipe/nomes";
import { dispensarSaida, ficarComOQueEspera } from "@/infraestrutura/equipe/lugar";
import type { Saida } from "@/infraestrutura/equipe/minhas";

type Props = {
  /** O nome da aba em que a pessoa está. */
  titulo: "Táticas" | "Treinos";
  saida: Saida;
  aoVer: () => unknown;
};

/** A equipe saiu do aparelho sem a pessoa pedir: diz por quê, e onde está o que é dela. */
export function SaiuDaEquipe({ titulo, saida, aoVer }: Props) {
  const margens = useSafeAreaInsets();
  const { motivo } = saida;
  const espera = motivo === "entre de novo" && saida.esperando.length > 0;
  const semLugar = motivo !== "entre de novo" && Boolean(saida.semLugar?.length);
  const [naoCoube, setNaoCoube] = useState(false);
  const ver = (depois = saida) => void dispensarSaida(depois).then(aoVer);
  async function ficar() {
    if (espera && (await ficarComOQueEspera())) return ver({ ...saida, esperando: [] });
    setNaoCoube(true);
  }
  /** Reler já tenta guardar de novo. Se coube, o aviso muda ou some. */
  async function tentar() {
    setNaoCoube(false);
    await aoVer();
    setNaoCoube(true);
  }
  const verMinhas = titulo === "Táticas" ? "Ver minhas táticas" : "Ver meus treinos";
  return (
    <View style={estilos.tela}>
      <StatusBar style="dark" />
      <Coluna style={{ paddingTop: margens.top }}>
        <View style={estilos.topo}>
          <Texto role="heading" aria-level={1} tamanho={26} peso={800} style={estilos.titulo}>
            {titulo}
          </Texto>
        </View>
        {/* Muitos nomes, ou compridos, passam da altura: os botões continuam ao alcance. */}
        <ScrollView contentContainerStyle={estilos.corpo}>
          <Aviso icone={semLugar ? "alerta" : "gente"} {...explicarSaida(saida)}>
            <NaoGuardou
              falha={
                naoCoube && (espera || semLugar)
                  ? "O aparelho não guardou. Libere espaço e tente de novo."
                  : null
              }
            />
            <View style={estilos.botoes}>
              {motivo === "entre de novo" && (
                <Botao aoTocar={() => router.push("/equipe")}>Entrar</Botao>
              )}
              {semLugar && <Botao aoTocar={() => void tentar()}>Tentar de novo</Botao>}
              {espera && (
                <Botao tipo="secundario" aoTocar={() => void ficar()}>
                  Guardar só neste celular
                </Botao>
              )}
              <Botao
                tipo={espera || semLugar ? "texto" : motivo === "saiu" ? "principal" : "secundario"}
                aoTocar={() => ver()}
              >
                {verMinhas}
              </Botao>
            </View>
          </Aviso>
        </ScrollView>
      </Coluna>
    </View>
  );
}

function explicarSaida(saida: Saida): { titulo: string; texto: string } {
  if (saida.motivo === "não coube") {
    return { titulo: SEM_ESPACO, texto: `A ${dizerQueNaoCoube(saida.semLugar)}` };
  }
  const { equipe } = saida;
  if (saida.motivo === "entre de novo") {
    const nomes = saida.esperando;
    return {
      titulo: "Entre de novo",
      texto: `Sua entrada neste celular não vale mais, e ${equipe} saiu daqui. ${
        nomes.length > 0
          ? `A equipe ainda não viu: ${enumerar(nomes)}. Entre para enviar.`
          : AS_SUAS_FICAM
      }`,
    };
  }
  const { resgatados, semLugar = [] } = saida;
  const ficou =
    resgatados.length > 0
      ? [`O que você tinha mudado e a equipe não viu ficou aqui: ${enumerar(resgatados)}.`]
      : [];
  if (semLugar.length > 0) {
    const naoCoube = `Você não está mais em ${equipe}, e a ${dizerQueNaoCoube(semLugar)}`;
    return { titulo: SEM_ESPACO, texto: [naoCoube, ...ficou].join(" ") };
  }
  return {
    titulo: `Você não está mais em ${equipe}`,
    texto: ["As táticas da equipe saíram deste celular.", AS_SUAS_FICAM, ...ficou].join(" "),
  };
}

const AS_SUAS_FICAM = "As que são só suas continuam aqui.";
const SEM_ESPACO = "Falta espaço neste celular";
const dizerQueNaoCoube = (nomes: readonly string[]) =>
  `sua mudança em ${enumerar(nomes)} ainda não coube em Só neste celular. Libere espaço e tente de novo.`;

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  topo: { minHeight: 60, paddingHorizontal: 20, paddingVertical: 8, justifyContent: "center" },
  titulo: { letterSpacing: -0.5 },
  corpo: { paddingHorizontal: 20, paddingVertical: 10 },
  botoes: { gap: 10 },
});
