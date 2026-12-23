import { useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { NaoGuardou } from "@/compartilhado/controles/NaoGuardou";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { apagarRascunhoSeFor } from "@/infraestrutura/equipe/rascunhos";
import { nomearRascunho } from "@/infraestrutura/equipe/resgate";
import { acharDeQuem } from "./lugar";

type Props = {
  lugar: Lugar;
  /** Da tática ou do treino que a pessoa quer editar. */
  id: string;
  /** A tela em que a pergunta aparece. */
  emoldurar: (pergunta: ReactNode) => ReactNode;
  /** Lê outra vez: sem o rascunho, a edição parte do que a equipe tem. */
  aoDescartar: () => unknown;
  /** O editor, com o que a pessoa já tinha mudado. */
  children: ReactNode;
};

/**
 * Quem volta ao editor com uma mudança que a equipe não viu escolhe se continua dela. Sem perguntar, quem
 * acabou de ver a versão salva acharia que está editando essa.
 */
export function RetomarRascunho({ lugar, id, emoldurar, aoDescartar, children }: Props) {
  // Quem vem de "Toque para continuar" já escolheu.
  const { continuar } = useLocalSearchParams<{ continuar?: string }>();
  const [continua, setContinua] = useState(continuar === "sim");
  const [descartando, setDescartando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const { marcarMudanca, ehEco } = useEcoDoToque();
  const rascunho = lugar.rascunhos.find(({ registro }) => registro.id === id);
  const deQuem = acharDeQuem(lugar);
  if (continua || !rascunho || !deQuem) return children;
  const nome = nomearRascunho(rascunho);

  const perguntar = (sim: boolean) => () => {
    if (ehEco()) return;
    marcarMudanca();
    setDescartando(sim);
  };
  async function descartar() {
    if (ehEco()) return;
    try {
      await apagarRascunhoSeFor({ ...deQuem!, tipo: rascunho!.tipo, id }, rascunho!);
      setDescartando(false);
      await aoDescartar();
    } catch {
      setFalhou(true);
    }
  }

  return (
    <>
      {emoldurar(
        <Aviso
          icone="alerta"
          titulo="Você tem uma mudança que a equipe não viu"
          texto={`O que você mudou em ${nome} está guardado neste celular. Continue de onde parou, ou descarte para partir da versão da equipe.`}
        >
          <View style={estilos.botoes}>
            <Botao aoTocar={() => setContinua(true)}>Continuar a minha</Botao>
            <Botao tipo="perigo" aoTocar={perguntar(true)}>
              Descartar a minha
            </Botao>
          </View>
        </Aviso>,
      )}
      {descartando && (
        <Gaveta
          titulo="Descartar a sua mudança?"
          apoio={`O que você mudou em ${nome} se perde. A versão da equipe fica como está.`}
          aoFechar={perguntar(false)}
        >
          <NaoGuardou falha={falhou ? "O aparelho não deixou. Tente de novo." : null} />
          <View style={estilos.botoes}>
            <Botao tipo="secundario" aoTocar={perguntar(false)}>
              Voltar
            </Botao>
            <Botao tipo="definitivo" aoTocar={() => void descartar()}>
              Descartar de vez
            </Botao>
          </View>
        </Gaveta>
      )}
    </>
  );
}

const estilos = StyleSheet.create({ botoes: { gap: 10 } });
