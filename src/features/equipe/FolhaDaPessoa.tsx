import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { EscolhaDePosicao } from "@/compartilhado/controles/SeletorDePosicao";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { PapelDoConvite } from "@/dominio/equipe/convite";
import { acoesSobre, type Equipe, type Membro } from "@/dominio/equipe/equipe";
import { POSICOES_NA_EQUIPE, type PosicaoNaEquipe } from "@/dominio/equipe/posicao";
import { EscolhaDePapel } from "./EscolhaDePapel";
import { Etapa } from "./Etapa";
import { FRASES } from "./frases";
import { equipesNoBanco } from "./lerMinhaEquipe";
import { Pergunta } from "./Pergunta";
import { useEnvio } from "./useEnvio";

type Props = {
  equipe: Equipe;
  membro: Membro;
  ehVoce: boolean;
  /** Traz como a equipe ficou. */
  reler: () => Promise<unknown>;
  aoFechar: () => void;
};

/** O que dá para mudar em alguém da equipe. O que o papel de quem olha não permite nem aparece. */
export function FolhaDaPessoa({ equipe, membro, ehVoce, reler, aoFechar }: Props) {
  const [pergunta, setPergunta] = useState<"remover" | "passar a posse" | null>(null);
  const envio = useEnvio(reler);
  const { pessoaId, nome } = membro;
  const voltar = () => setPergunta(null);

  if (pergunta === "remover") {
    return (
      <Gaveta titulo={`Remover ${nome}?`} comFechar aoFechar={aoFechar}>
        <Etapa key="remover">
          <Pergunta
            textos={[
              `${nome} deixa de ver as táticas e os treinos de ${equipe.nome}.`,
              "Todos os links de convite são cancelados. Para chamar mais gente, crie outro.",
            ]}
            falha={envio.falha}
            confirmar={{
              nome: envio.enviando ? "Removendo…" : "Remover",
              tipo: "definitivo",
              aoTocar: () =>
                void envio.enviar(() => equipesNoBanco.remover(equipe.id, pessoaId), aoFechar),
            }}
            aoVoltar={voltar}
          />
        </Etapa>
      </Gaveta>
    );
  }
  if (pergunta === "passar a posse") {
    return (
      <Gaveta titulo={`Passar a posse para ${nome}?`} comFechar aoFechar={aoFechar}>
        <Etapa key="passar">
          <Pergunta
            textos={[
              `${nome} fica como Técnico de ${equipe.nome}, e você, como Editor. Depois, só ${nome} pode devolver.`,
              "Os links que chamam editor são cancelados.",
            ]}
            falha={envio.falha}
            confirmar={{
              nome: envio.enviando ? "Passando…" : "Passar a posse",
              aoTocar: () =>
                void envio.enviar(() => equipesNoBanco.passarPosse(equipe.id, pessoaId), aoFechar),
            }}
            aoVoltar={voltar}
          />
        </Etapa>
      </Gaveta>
    );
  }
  return (
    <Gaveta titulo={nome} comFechar aoFechar={aoFechar}>
      <Etapa key="mudar">
        <Mudancas
          equipe={equipe}
          membro={membro}
          ehVoce={ehVoce}
          reler={reler}
          aoPerguntar={setPergunta}
        />
      </Etapa>
    </Gaveta>
  );
}

type PropsDasMudancas = Omit<Props, "aoFechar"> & {
  aoPerguntar: (pergunta: "remover" | "passar a posse") => void;
};

function Mudancas({ equipe, membro, ehVoce, reler, aoPerguntar }: PropsDasMudancas) {
  const { enviando, falha, enviar } = useEnvio(reler);
  /** O que a pessoa tocou aparece na hora, e volta ao que é se o banco recusar. */
  const [pedido, setPedido] = useState<Partial<Pick<Membro, "papel" | "posicao">>>({});
  const [rebaixou, setRebaixou] = useState(false);
  const acoes = acoesSobre(equipe.meuPapel, ehVoce);
  const { pessoaId, papel, posicao } = enviando ? { ...membro, ...pedido } : membro;

  function definirPosicao(nova: PosicaoNaEquipe) {
    if (enviando) return;
    setPedido({ posicao: nova });
    void enviar(() => equipesNoBanco.definirPosicao(equipe.id, pessoaId, nova));
  }

  function mudarPapel(novo: PapelDoConvite) {
    if (enviando) return;
    setPedido({ papel: novo });
    void enviar(
      () => equipesNoBanco.mudarPapel(equipe.id, pessoaId, novo),
      () => setRebaixou(novo === "atleta"),
    );
  }

  return (
    <>
      <Secao titulo="Posição">
        <EscolhaDePosicao
          rotulo="Posição"
          posicoes={POSICOES_NA_EQUIPE}
          escolhida={posicao}
          aoEscolher={definirPosicao}
        />
      </Secao>
      {acoes.includes("mudarPapel") && papel !== "dono" && (
        <Secao titulo="Na equipe, é">
          <EscolhaDePapel rotulo="Na equipe, é" escolhido={papel} aoEscolher={mudarPapel} />
        </Secao>
      )}
      {falha ? (
        <Alerta {...FRASES[falha]} />
      ) : (
        rebaixou && (
          <Texto role="status" tamanho={14} peso={600}>
            Os links que essa pessoa criou e os que chamam editor foram cancelados.
          </Texto>
        )
      )}
      {acoes.includes("remover") && (
        <View style={estilos.botoes}>
          <Botao
            tipo="secundario"
            style={estilos.botao}
            aoTocar={() => aoPerguntar("passar a posse")}
          >
            Passar a posse
          </Botao>
          <Botao tipo="perigo" style={estilos.botao} aoTocar={() => aoPerguntar("remover")}>
            Remover
          </Botao>
        </View>
      )}
    </>
  );
}

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={estilos.secao}>
      <Texto tamanho={14} peso={700} cor={cores.suave}>
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  secao: { gap: 8 },
  botoes: { flexDirection: "row", gap: 10 },
  botao: { flex: 1 },
});
