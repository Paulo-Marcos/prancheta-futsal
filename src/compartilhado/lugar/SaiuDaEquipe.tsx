import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { NaoGuardou } from "@/compartilhado/controles/NaoGuardou";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import { enumerar } from "@/dominio/equipe/equipe";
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
  const { motivo, equipe } = saida;
  const nomes = motivo === "saiu" ? saida.resgatados : saida.esperando;
  const espera = motivo === "entre de novo" && nomes.length > 0;
  const [semLugar, setSemLugar] = useState(false);
  const ver = () => void dispensarSaida().then(aoVer);
  async function ficar() {
    if (await ficarComOQueEspera()) return ver();
    setSemLugar(true);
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
        <View style={estilos.corpo}>
          <Aviso
            icone="gente"
            titulo={motivo === "saiu" ? `Você não está mais em ${equipe}` : "Entre de novo"}
            texto={`${
              motivo === "saiu"
                ? "As táticas da equipe saíram deste celular."
                : `Sua entrada neste celular não vale mais, e ${equipe} saiu daqui.`
            } ${contarOQueFicou(espera, nomes)}`}
          >
            <NaoGuardou
              falha={semLugar ? "O aparelho não guardou. Libere espaço e tente de novo." : null}
            />
            <View style={estilos.botoes}>
              {motivo === "entre de novo" && (
                <Botao aoTocar={() => router.push("/equipe")}>Entrar</Botao>
              )}
              <Botao
                tipo={motivo === "saiu" ? "principal" : "secundario"}
                aoTocar={espera ? () => void ficar() : ver}
              >
                {espera ? "Guardar só neste celular" : verMinhas}
              </Botao>
            </View>
          </Aviso>
        </View>
      </Coluna>
    </View>
  );
}

function contarOQueFicou(espera: boolean, nomes: readonly string[]): string {
  if (espera) return `A equipe ainda não viu: ${enumerar(nomes)}. Entre para enviar.`;
  const guardou = `O que você tinha mudado e a equipe não viu ficou aqui: ${enumerar(nomes)}.`;
  return `As que são só suas continuam aqui.${nomes.length > 0 ? ` ${guardou}` : ""}`;
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  topo: { minHeight: 60, paddingHorizontal: 20, paddingVertical: 8, justifyContent: "center" },
  titulo: { letterSpacing: -0.5 },
  corpo: { paddingHorizontal: 20, paddingTop: 10 },
  botoes: { gap: 10 },
});
