import { Redirect, router } from "expo-router";
import { useCallback, useState } from "react";
import { View, StyleSheet } from "react-native";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Topo } from "@/compartilhado/controles/Topo";
import { ABRIR_DE_NOVO } from "@/compartilhado/lugar/frases";
import { useLeitura } from "@/compartilhado/useLeitura";
import { cores } from "@/compartilhado/tema/tema";
import { listarOQueLevar } from "@/dominio/equipe/levar";
import { lerRelogio } from "@/infraestrutura/aparelho/relogio";
import { lerParaLevar } from "@/infraestrutura/equipe/levar";
import { mudarDeLugar } from "@/infraestrutura/equipe/lugar";
import { Escolha } from "./Escolha";

type Props = {
  equipeId?: string;
  /** A única que já vem marcada, para quem veio dela. */
  taticaId?: string;
};

/** Põe numa equipe cópias do que a pessoa tem só no celular. */
export function TelaDeLevar({ equipeId, taticaId }: Props) {
  const [escolhida, setEscolhida] = useState(equipeId);
  // Outra equipe é outra lista: nada do que se marcou para uma vale para a outra.
  return (
    <ParaUma
      key={escolhida}
      equipeId={escolhida}
      taticaId={taticaId}
      aoTrocarDeEquipe={setEscolhida}
    />
  );
}

type ParaUmaProps = Props & { aoTrocarDeEquipe: (id: string) => void };

function ParaUma({ equipeId, taticaId, aoTrocarDeEquipe }: ParaUmaProps) {
  const buscar = useCallback(() => lerParaLevar(equipeId), [equipeId]);
  const { leitura, reler } = useLeitura(buscar, { emEdicao: true });

  if (typeof leitura === "string") {
    return (
      <Casca titulo="Levar para a equipe">
        {leitura === "lendo" ? (
          <Carregando texto="Vendo o que a equipe já tem…" />
        ) : (
          <Aviso
            icone="alerta"
            titulo="O que é seu não abriu"
            texto="O aparelho não deixou o app ler o que está guardado."
            acao={{ nome: "Tentar de novo", aoTocar: () => void reler() }}
          />
        )}
      </Casca>
    );
  }
  const { equipe, equipes, pessoaId, lido } = leitura;
  if (!equipe) return <Redirect href="/" />;
  const titulo = `Levar para ${equipe.nome}`;
  if ("falha" in lido) {
    const semSinal = lido.falha === "sem_internet";
    return (
      <Casca titulo={titulo}>
        <Aviso
          icone={semSinal ? "semSinal" : "alerta"}
          titulo={semSinal ? "Sem internet" : "A equipe não abriu"}
          texto={
            semSinal
              ? "Para levar, precisa de sinal. O que é seu continua aqui."
              : lido.falha === "app_mudou"
                ? `Faltou baixar uma parte do app. Tente de novo. ${ABRIR_DE_NOVO} O que é seu continua aqui.`
                : "O problema é nosso, não seu. O que é seu continua aqui."
          }
          acao={{ nome: "Tentar de novo", aoTocar: () => void reler() }}
        />
      </Casca>
    );
  }
  const itens = listarOQueLevar(lido.onde, lerRelogio().dia);
  if (itens.length === 0) {
    return (
      <Casca titulo={titulo}>
        <Aviso
          icone="certo"
          titulo="Não há o que levar"
          texto="Tudo o que está só neste celular a equipe já tem."
          acao={{
            nome: "Ver táticas da equipe",
            aoTocar: () => void mudarDeLugar(equipe.id).then(() => router.dismissTo("/")),
          }}
        />
      </Casca>
    );
  }
  return (
    <Escolha
      equipe={equipe}
      equipes={equipes}
      pessoaId={pessoaId}
      onde={lido.onde}
      itens={itens}
      soEsta={taticaId}
      aoTrocarDeEquipe={aoTrocarDeEquipe}
    />
  );
}

function Casca({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={estilos.tela}>
      <Coluna>
        <Topo titulo={titulo} />
        <View style={estilos.conteudo}>{children}</View>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20 },
});
