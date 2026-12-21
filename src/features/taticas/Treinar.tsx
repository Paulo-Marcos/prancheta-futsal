import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { BarrasDePasso } from "@/compartilhado/controles/BarrasDePasso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Icone } from "@/compartilhado/controles/Icone";
import { SeletorDePosicao } from "@/compartilhado/controles/SeletorDePosicao";
import { Texto } from "@/compartilhado/controles/Texto";
import type { Marca } from "@/compartilhado/quadra/MarcaDoToque";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { cores } from "@/compartilhado/tema/tema";
import {
  NOME_DA_POSICAO,
  type Desenho,
  type Posicao,
  type Variante,
} from "@/dominio/jogada/jogada";
import { quadroApos } from "@/dominio/jogada/quadro";
import { conferirToque, type Resposta } from "@/dominio/jogada/treinarPosicao";
import type { Ponto } from "@/dominio/quadra/medidas";
import { fraseDaResposta } from "./fraseDaResposta";
import { Painel } from "./Painel";
import { useEcoDoToque } from "./useEcoDoToque";
import { useReproducao } from "./useReproducao";

type Props = {
  variante: Variante;
  posicao: Posicao;
  aoEscolherPosicao: (posicao: Posicao) => void;
  aoRever: () => void;
};

type Tentativa = { toque: Ponto; resposta: Resposta };

/** O atleta diz para onde vai antes de ver: lembrar fixa mais do que assistir. */
export function Treinar({ variante, posicao, aoEscolherPosicao, aoRever }: Props) {
  const { desenho } = variante;
  const total = desenho.passos.length;
  const [feitos, setFeitos] = useState(0);
  const [tentativa, setTentativa] = useState<Tentativa | null>(null);
  const [acertos, setAcertos] = useState(0);
  const { passo, tempo, irPara, mostrarPasso } = useReproducao(total);
  const { marcarMudanca, ehEco } = useEcoDoToque();
  const vendo = passo > feitos;
  const acabou = feitos === total;

  function responder(toque: Ponto) {
    const resposta = conferirToque(desenho, feitos, posicao, toque);
    setTentativa({ toque, resposta });
    if (resposta.acertou) setAcertos(acertos + 1);
    marcarMudanca();
  }

  function continuar() {
    if (ehEco()) return;
    setTentativa(null);
    setFeitos(feitos + 1);
    irPara(feitos + 1);
    marcarMudanca();
  }

  function recomecar() {
    setTentativa(null);
    setFeitos(0);
    setAcertos(0);
    irPara(0);
    marcarMudanca();
  }

  function trocarDePosicao(nova: Posicao) {
    if (ehEco()) return;
    recomecar();
    aoEscolherPosicao(nova);
  }

  const marca = tentativa && marcaDe(desenho, feitos + 1, posicao, tentativa);
  const quemSou = `Você é ${posicao}, ${NOME_DA_POSICAO[posicao]}.`;

  return (
    <>
      <Quadra
        desenho={desenho}
        passo={passo}
        tempo={tempo}
        voce={posicao}
        comSetas={vendo}
        marca={marca}
        rotulo={tentativa ? `${quemSou} Seu toque e o ponto combinado.` : quemSou}
        aoTocar={tentativa || acabou ? undefined : responder}
      />
      <Painel style={estilos.painel}>
        <BarrasDePasso total={total} feitos={tentativa ? feitos + 1 : feitos} />
        {tentativa ? (
          <>
            <View aria-live="polite" style={estilos.explicacao}>
              <Selo resposta={tentativa.resposta} />
              <Texto tamanho={18} peso={600}>
                {desenho.passos[feitos]?.texto}
              </Texto>
            </View>
            <View style={estilos.botoes}>
              <Botao
                tipo="secundario"
                aoTocar={() => !ehEco() && mostrarPasso(feitos + 1)}
                style={estilos.botao}
              >
                Ver o movimento
              </Botao>
              <Botao aoTocar={continuar} style={estilos.botao}>
                {feitos + 1 === total ? "Ver resultado" : "Continuar"}
              </Botao>
            </View>
          </>
        ) : (
          <>
            <View aria-live="polite">
              <Texto role="heading" aria-level={2} tamanho={24} peso={800} style={estilos.titulo}>
                {acabou ? `Você acertou ${acertos} de ${total}` : "Para onde você vai agora?"}
              </Texto>
              <Texto tamanho={16} cor={cores.suave} style={estilos.apoio}>
                {acabou
                  ? conselho(acertos, total)
                  : "Toque no ponto da quadra. Se você fica parado, toque em você."}
              </Texto>
            </View>
            <View style={estilos.rodape}>
              <SeletorDePosicao escolhida={posicao} aoEscolher={trocarDePosicao} />
              {acabou && (
                <View style={estilos.fila}>
                  <Botao tipo="secundario" aoTocar={aoRever} style={estilos.botao}>
                    Rever os passos
                  </Botao>
                  <Botao aoTocar={() => !ehEco() && recomecar()} style={estilos.botao}>
                    Treinar de novo
                  </Botao>
                </View>
              )}
            </View>
          </>
        )}
      </Painel>
    </>
  );
}

/** Quem acertou que fica parado já está no ponto: a marca só taparia a letra dele. */
function marcaDe(
  desenho: Desenho,
  passo: number,
  posicao: Posicao,
  { toque, resposta: { acertou, ficaParado } }: Tentativa,
): Marca | null {
  const alvo = quadroApos(desenho, passo).pecas[posicao];
  if (!alvo || (acertou && ficaParado)) return null;
  return { toque, alvo, acertou };
}

function Selo({ resposta }: { resposta: Resposta }) {
  const cor = resposta.acertou ? cores.ok : cores.erro;
  return (
    <View style={[estilos.selo, !resposta.acertou && estilos.seloDeErro]}>
      <Icone nome={resposta.acertou ? "certo" : "errado"} tamanho={18} cor={cor} espessura={3} />
      <Texto tamanho={14} peso={700} cor={cor}>
        {fraseDaResposta(resposta)}
      </Texto>
    </View>
  );
}

function conselho(acertos: number, total: number): string {
  if (acertos === total) return "Você sabe sua parte. Experimente outra posição ou variante.";
  return "Reveja os passos em Aprender e tente de novo.";
}

const estilos = StyleSheet.create({
  painel: { gap: 16 },
  explicacao: { gap: 10 },
  titulo: { letterSpacing: -0.3 },
  apoio: { marginTop: 6 },
  selo: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 6,
    paddingLeft: 8,
    paddingRight: 12,
    borderRadius: 10,
    backgroundColor: cores.okFundo,
  },
  seloDeErro: { backgroundColor: cores.erroFundo },
  fila: { flexDirection: "row", gap: 10 },
  botoes: { flexDirection: "row", gap: 10, marginTop: "auto" },
  botao: { flex: 1 },
  rodape: { marginTop: "auto", gap: 16 },
});
