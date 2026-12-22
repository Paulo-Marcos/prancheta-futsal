import { useState } from "react";
import { StyleSheet, View } from "react-native";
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
import { equipesNoBanco } from "./lerMinhaEquipe";
import { Pergunta } from "./Pergunta";
import { useEnvio } from "./useEnvio";

type Props = {
  conta: Conta;
  equipes: readonly Equipe[];
  /** Nula para quem ainda não tem equipe. */
  equipe: Equipe | null;
  reler: () => Promise<unknown>;
  aoExcluir: () => void;
  aoFechar: () => void;
};

/** Quem entrou e as três saídas: deste celular, da equipe e do app de vez. */
export function FolhaDaConta(props: Props) {
  const { conta, equipes, equipe, reler, aoExcluir, aoFechar } = props;
  const [saida, setSaida] = useState<"da equipe" | "excluir" | null>(null);
  const envio = useEnvio(reler);
  const voltar = () => setSaida(null);

  if (saida === "da equipe" && equipe) {
    const impede = impedimentoDeSair(equipe);
    return (
      <Gaveta titulo={`Sair de ${equipe.nome}?`} comFechar aoFechar={aoFechar}>
        <Etapa key="da equipe">
          {impede ? (
            <Impedida
              texto={
                impede === "sozinho"
                  ? "Só tem você nesta equipe, e toda equipe precisa de um Técnico. Convide alguém, passe a posse e depois saia."
                  : FRASES.transfira_a_posse.texto
              }
              aoEntender={aoFechar}
            />
          ) : (
            <Pergunta
              textos={[
                "Você deixa de ver as táticas e os treinos desta equipe. Para voltar, só com um convite.",
                ...(pode(equipe.meuPapel, "convidarAtleta")
                  ? ["Os links de convite que você criou deixam de valer."]
                  : []),
              ]}
              falha={envio.falha}
              confirmar={{
                nome: envio.enviando ? "Saindo…" : "Sair da equipe",
                aoTocar: () =>
                  void envio.enviar(
                    () => equipesNoBanco.remover(equipe.id, conta.pessoaId),
                    aoFechar,
                  ),
              }}
              aoVoltar={voltar}
            />
          )}
        </Etapa>
      </Gaveta>
    );
  }

  if (saida === "excluir") {
    const { seguram, vaoJunto } = preverExclusao(equipes);
    return (
      <Gaveta titulo="Excluir sua conta?" comFechar aoFechar={aoFechar}>
        <Etapa key="excluir">
          {seguram.length > 0 ? (
            <Impedida
              texto={`Antes, passe a posse de ${enumerar(seguram.map(({ nome }) => nome))}. Toda equipe precisa de um Técnico.`}
              aoEntender={aoFechar}
            />
          ) : (
            <Pergunta
              textos={[
                "Seu nome, foto, e-mail e o que você marcou como estudado são apagados. As táticas que você criou ficam com a equipe. Não dá para desfazer.",
                ...(vaoJunto.length > 0
                  ? [
                      `Só tem você em ${enumerar(vaoJunto.map(({ nome }) => nome))}: ${vaoJunto.length > 1 ? "essas equipes também são apagadas" : "essa equipe também é apagada"}, com tudo o que tem nela.`,
                    ]
                  : []),
              ]}
              falha={envio.falha}
              confirmar={{
                nome: envio.enviando ? "Excluindo…" : "Excluir minha conta",
                tipo: "definitivo",
                aoTocar: () =>
                  void envio.enviar(equipesNoBanco.excluirConta, async () => {
                    aoExcluir();
                    await sair();
                  }),
              }}
              aoVoltar={voltar}
            />
          )}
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
          <Botao tipo="secundario" aoTocar={() => void envio.enviar(sair)}>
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

/** Não dá ainda: diz o que fazer antes. */
function Impedida({ texto, aoEntender }: { texto: string; aoEntender: () => void }) {
  return (
    <>
      <Texto tamanho={16} style={estilos.explicacao}>
        {texto}
      </Texto>
      <Botao comFoco aoTocar={aoEntender}>
        Entendi
      </Botao>
    </>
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
