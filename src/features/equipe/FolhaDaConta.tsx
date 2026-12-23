import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { buscarPacote } from "@/compartilhado/lugar/pacote";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import {
  enumerar,
  impedimentoDeSair,
  preverExclusao,
  type Conta,
  type Equipe,
} from "@/dominio/equipe/equipe";
import { pode } from "@/dominio/equipe/papeis";
import { sair } from "@/infraestrutura/equipe/conta";
import { Etapa } from "./Etapa";
import { FRASES } from "./frases";
import { equipesDe } from "./lerMinhaEquipe";
import { Pergunta } from "./Pergunta";
import { QuemFica } from "./QuemFica";
import { useEnvio, type Reler } from "./useEnvio";
import { usePendentes } from "./usePendentes";

type Props = {
  conta: Conta;
  equipes: readonly Equipe[];
  /** Nula para quem ainda não tem equipe. */
  equipe: Equipe | null;
  reler: Reler;
  aoExcluir: () => void;
  /** Leva à lista da equipe, para passar a posse. */
  aoEscolherQuemFica: (equipeId: string) => void;
  aoFechar: () => void;
};

/** Quem entrou e as três saídas: deste celular, da equipe e do app de vez. */
export function FolhaDaConta(props: Props) {
  const { conta, equipes, equipe, reler, aoExcluir, aoEscolherQuemFica, aoFechar } = props;
  const [saida, setSaida] = useState<"da conta" | "da equipe" | "excluir" | null>(null);
  const { acharPendentes, acharAoSairDaConta } = usePendentes(conta.pessoaId, equipes);
  const sairDaConta = () => sair(conta.pessoaId, acharAoSairDaConta().chaves);
  const envio = useEnvio(reler);
  const voltar = () => setSaida(null);

  if (saida === "da conta") {
    return (
      <Gaveta titulo="Sair da conta?" comFechar aoFechar={aoFechar}>
        <Etapa key="da conta">
          <Pergunta
            textos={acharAoSairDaConta().avisos}
            falha={envio.falha}
            confirmar={{
              nome: envio.enviando ? "Saindo…" : "Sair mesmo assim",
              tipo: "definitivo",
              aoTocar: () => void envio.enviar(sairDaConta),
            }}
            aoVoltar={voltar}
          />
        </Etapa>
      </Gaveta>
    );
  }
  /** Sem isto, a leitura seguinte trataria a saída como surpresa e avisaria a pessoa dela. */
  const deixar = (esta: Equipe) => async () => {
    const deQuem = { equipeId: esta.id, pessoaId: conta.pessoaId };
    await (await buscarPacote()).deixarEquipe(deQuem, acharPendentes(esta).alvos);
    aoFechar();
  };
  if (saida === "da equipe" && equipe) {
    const impede = impedimentoDeSair(equipe);
    if (impede === "passe a posse") {
      return (
        <QuemFica
          texto="Passe a posse para alguém e depois saia."
          aoEscolher={() => aoEscolherQuemFica(equipe.id)}
          aoFechar={aoFechar}
        />
      );
    }
    if (impede === "sozinho") {
      return (
        <Gaveta titulo="Só tem você na equipe" comFechar aoFechar={aoFechar}>
          <Etapa key="sozinho">
            <Pergunta
              textos={[
                "Para sair, a equipe precisa ser excluída, com as táticas e os treinos que estão nela. O que é só seu continua neste celular.",
                ...acharPendentes(equipe).avisos,
              ]}
              falha={envio.falha}
              confirmar={{
                nome: envio.enviando ? "Excluindo…" : "Excluir equipe",
                tipo: "definitivo",
                aoTocar: () =>
                  void envio.enviar(
                    () => equipesDe(conta.pessoaId).excluirSozinho(equipe.id),
                    deixar(equipe),
                  ),
              }}
              aoVoltar={voltar}
            />
          </Etapa>
        </Gaveta>
      );
    }
    return (
      <Gaveta titulo={`Sair de ${equipe.nome}?`} comFechar aoFechar={aoFechar}>
        <Etapa key="da equipe">
          <Pergunta
            textos={[
              "Você deixa de ver as táticas e os treinos desta equipe. Para voltar, só com um convite.",
              ...(pode(equipe.meuPapel, "convidarAtleta")
                ? ["Os links de convite que você criou deixam de valer."]
                : []),
              ...acharPendentes(equipe).avisos,
            ]}
            falha={envio.falha}
            confirmar={{
              nome: envio.enviando ? "Saindo…" : "Sair da equipe",
              aoTocar: () =>
                void envio.enviar(
                  () => equipesDe(conta.pessoaId).remover(equipe.id, conta.pessoaId),
                  deixar(equipe),
                ),
            }}
            aoVoltar={voltar}
          />
        </Etapa>
      </Gaveta>
    );
  }

  if (saida === "excluir") {
    const { seguram, vaoJunto } = preverExclusao(equipes);
    // A que já está aberta primeiro: é uma por vez, e trocar de tela sem precisar confunde.
    const primeira = seguram.find(({ id }) => id === equipe?.id) ?? seguram[0];
    if (primeira) {
      const nomes = enumerar(seguram.map(({ nome }) => nome));
      return (
        <QuemFica
          texto={`Passe a posse de ${nomes} e depois exclua a conta.`}
          aoEscolher={() => aoEscolherQuemFica(primeira.id)}
          aoFechar={aoFechar}
        />
      );
    }
    return (
      <Gaveta titulo="Excluir sua conta?" comFechar aoFechar={aoFechar}>
        <Etapa key="excluir">
          <Pergunta
            textos={[
              `A conta ${conta.email} é excluída: nome, foto, e-mail e o que você marcou como estudado são apagados. As táticas que você criou ficam com a equipe. Não dá para desfazer.`,
              ...(equipes.some(({ meuPapel }) => pode(meuPapel, "convidarAtleta"))
                ? ["Os convites que você criou deixam de valer."]
                : []),
              ...(vaoJunto.length > 0
                ? [
                    `Só tem você em ${enumerar(vaoJunto.map(({ nome }) => nome))}: ${vaoJunto.length > 1 ? "essas equipes também são apagadas, com tudo o que tem nelas" : "essa equipe também é apagada, com tudo o que tem nela"}.`,
                  ]
                : []),
              ...acharPendentes().avisos,
            ]}
            falha={envio.falha}
            confirmar={{
              nome: envio.enviando ? "Excluindo…" : "Excluir minha conta",
              tipo: "definitivo",
              aoTocar: () =>
                void envio.enviar(
                  () => equipesDe(conta.pessoaId).excluirConta(),
                  async () => {
                    aoExcluir();
                    await sairDaConta();
                  },
                ),
            }}
            aoVoltar={voltar}
          />
        </Etapa>
      </Gaveta>
    );
  }

  return (
    <Gaveta titulo="Sua conta" comFechar aoFechar={aoFechar}>
      <Etapa key="conta">
        <View style={estilos.quem}>
          <View aria-hidden style={estilos.disco}>
            <Texto tamanho={19} peso={800} cor={cores.cartao}>
              {(conta.nome || conta.email).charAt(0).toUpperCase()}
            </Texto>
          </View>
          <View style={estilos.textos}>
            {conta.nome !== "" && (
              <Texto tamanho={17} peso={700} numberOfLines={1}>
                {conta.nome}
              </Texto>
            )}
            <Texto cor={cores.suave} numberOfLines={1}>
              {conta.email}
            </Texto>
          </View>
        </View>
        {envio.falha ? (
          <Alerta {...FRASES[envio.falha]} />
        ) : (
          <Texto style={estilos.explicacao}>
            Ao sair, as táticas da equipe saem deste celular. As que são só suas continuam.
          </Texto>
        )}
        <View style={estilos.saidas}>
          <Botao
            tipo="secundario"
            aoTocar={() =>
              acharAoSairDaConta().avisos.length > 0
                ? setSaida("da conta")
                : void envio.enviar(sairDaConta)
            }
          >
            {envio.enviando ? "Saindo…" : "Sair da conta"}
          </Botao>
          {equipe && (
            <Botao tipo="secundario" aoTocar={() => setSaida("da equipe")}>
              {`Sair de ${equipe.nome}`}
            </Botao>
          )}
          <Botao tipo="perigo" style={estilos.baixo} aoTocar={() => setSaida("excluir")}>
            Excluir minha conta
          </Botao>
        </View>
      </Etapa>
    </Gaveta>
  );
}

const estilos = StyleSheet.create({
  quem: { flexDirection: "row", alignItems: "center", gap: 12 },
  disco: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: cores.marinho,
    alignItems: "center",
    justifyContent: "center",
  },
  textos: { flex: 1 },
  explicacao: { lineHeight: 22 },
  saidas: { gap: 10 },
  baixo: { minHeight: 44 },
});
