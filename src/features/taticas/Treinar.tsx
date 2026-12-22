import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { BarrasDePasso } from "@/compartilhado/controles/BarrasDePasso";
import { Botao } from "@/compartilhado/controles/Botao";
import { SeletorDePosicao } from "@/compartilhado/controles/SeletorDePosicao";
import { Texto } from "@/compartilhado/controles/Texto";
import { encaixarQuadra, type Area } from "@/compartilhado/quadra/enquadramento";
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
import { Painel, PAINEL_ESSENCIAL, PAINEL_DO_RESULTADO } from "@/compartilhado/controles/Painel";
import { PassosRespondidos, TituloDoResultado } from "./Resultado";
import { Selo } from "./Selo";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { useReproducao } from "./useReproducao";

type Props = {
  variante: Variante;
  posicao: Posicao;
  aoEscolherPosicao: (posicao: Posicao) => void;
  /** Leva ao passo em Aprender, com o foco junto se a pessoa usa o teclado. */
  aoRever: (passo: number, peloTeclado: boolean) => void;
  area: Area | null;
};

type Tentativa = { toque: Ponto; semToque: boolean; resposta: Resposta };

/** O atleta diz para onde vai antes de ver: lembrar fixa mais do que assistir. */
export function Treinar({ variante, posicao, aoEscolherPosicao, aoRever, area }: Props) {
  const { desenho } = variante;
  const total = desenho.passos.length;
  const [respostas, setRespostas] = useState<boolean[]>([]);
  const [tentativa, setTentativa] = useState<Tentativa | null>(null);
  const [mirando, setMirando] = useState(false);
  // Quem responde pelo teclado leva o foco junto: da quadra para Continuar e de volta.
  const [peloTeclado, setPeloTeclado] = useState(false);
  const { passo, tempo, deslizarAte, mostrarPasso } = useReproducao(total);
  const { marcarMudanca, ehEco } = useEcoDoToque();

  const feitos = tentativa ? respostas.length - 1 : respostas.length;
  const vendo = passo > feitos;
  const acabou = feitos === total;
  const lugar = quadroApos(desenho, feitos).pecas[posicao];
  const { alturaMaxima, encolheu } = encaixarQuadra(
    area,
    acabou ? PAINEL_DO_RESULTADO : PAINEL_ESSENCIAL,
  );

  function responder(toque: Ponto, semToque = false) {
    if (ehEco()) return;
    const resposta = conferirToque(desenho, feitos, posicao, toque);
    setTentativa({ toque, semToque, resposta });
    setRespostas([...respostas, resposta.acertou]);
    setMirando(false);
    // Ver o movimento é a resposta: quem precisasse pedir veria as peças pularem ao continuar.
    mostrarPasso(feitos + 1);
    marcarMudanca();
  }

  function continuar() {
    if (ehEco()) return;
    setTentativa(null);
    deslizarAte(feitos + 1);
    marcarMudanca();
  }

  function voltarAoInicio() {
    setTentativa(null);
    setRespostas([]);
    deslizarAte(0);
  }

  function recomecar() {
    if (ehEco()) return;
    voltarAoInicio();
    marcarMudanca();
  }

  function trocarDePosicao(nova: Posicao) {
    if (ehEco()) return;
    voltarAoInicio();
    // Só ao sair do resultado, e pelo dedo, um botão novo nasce embaixo dele. Nos outros casos, a
    // próxima escolha pode vir logo: quem usa as setas aperta uma atrás da outra.
    if (acabou && !peloTeclado) marcarMudanca();
    // A quadra que nasce agora não pode tirar o foco da posição recém-escolhida.
    setPeloTeclado(false);
    aoEscolherPosicao(nova);
  }

  const marca = tentativa && marcaDe(desenho, feitos + 1, posicao, tentativa);
  const quemSou = `Você é ${posicao}, ${NOME_DA_POSICAO[posicao]}.`;

  return (
    <View
      style={estilos.tela}
      onKeyDownCapture={() => setPeloTeclado(true)}
      onStartShouldSetResponderCapture={() => {
        setPeloTeclado(false);
        return false;
      }}
    >
      <Quadra
        desenho={desenho}
        passo={passo}
        tempo={tempo}
        voce={posicao}
        comSetas={vendo}
        marca={marca}
        rotulo={tentativa ? `${quemSou} ${descreverMarca(marca)}` : quemSou}
        alturaMaxima={alturaMaxima}
        toque={
          tentativa || acabou || !lugar
            ? undefined
            : {
                aoTocar: responder,
                inicioDaMira: lugar,
                aoMirar: setMirando,
                comFoco: peloTeclado,
              }
        }
      />
      <Painel style={encolheu ? estilos.painelBaixo : estilos.painel}>
        {!acabou && <BarrasDePasso total={total} feitos={respostas.length} />}
        <View aria-live="polite">
          {acabou ? (
            <TituloDoResultado respostas={respostas} />
          ) : tentativa ? (
            <View style={{ gap: encolheu ? 8 : 10 }}>
              <Selo resposta={tentativa.resposta} />
              <Texto tamanho={encolheu ? 17 : 18} peso={600}>
                {desenho.passos[feitos]?.texto}
              </Texto>
            </View>
          ) : (
            <Pergunta mirando={mirando} />
          )}
        </View>
        {tentativa ? (
          <View style={estilos.botoes}>
            <Botao
              tipo="secundario"
              aoTocar={() => !ehEco() && mostrarPasso(feitos + 1)}
              style={estilos.botao}
            >
              Ver de novo
            </Botao>
            <Botao aoTocar={continuar} comFoco={peloTeclado} style={estilos.botao}>
              {feitos + 1 === total ? "Ver resultado" : "Continuar"}
            </Botao>
          </View>
        ) : (
          <>
            {acabou ? (
              <PassosRespondidos
                respostas={respostas}
                aoRever={(escolhido) => !ehEco() && aoRever(escolhido, peloTeclado)}
                comFoco={peloTeclado}
              />
            ) : (
              <Botao
                tipo="secundario"
                aoTocar={() => lugar && responder(lugar, true)}
                style={estilos.parado}
              >
                Fico parado
              </Botao>
            )}
            <View style={estilos.rodape}>
              <SeletorDePosicao escolhida={posicao} aoEscolher={trocarDePosicao} />
            </View>
            {acabou && <Botao aoTocar={recomecar}>Treinar de novo</Botao>}
          </>
        )}
      </Painel>
    </View>
  );
}

function Pergunta({ mirando }: { mirando: boolean }) {
  return (
    <>
      <Texto role="heading" aria-level={2} tamanho={24} peso={800} style={estilos.titulo}>
        Para onde você vai agora?
      </Texto>
      <Texto tamanho={16} cor={cores.suave} style={estilos.apoio}>
        {mirando ? "Mova a mira com as setas e confirme com Enter." : "Toque no ponto da quadra."}
      </Texto>
    </>
  );
}

/** Quem acertou que fica parado já está no ponto: a marca só taparia a letra dele. */
function marcaDe(
  desenho: Desenho,
  passo: number,
  posicao: Posicao,
  { toque, semToque, resposta: { acertou, ficaParado } }: Tentativa,
): Marca | null {
  const alvo = quadroApos(desenho, passo).pecas[posicao];
  if (!alvo || (acertou && ficaParado)) return null;
  return { toque, alvo, acertou, semToque };
}

function descreverMarca(marca: Marca | null): string {
  if (!marca) return "Você fica parado.";
  return marca.semToque
    ? "Você escolheu ficar parado; o ponto combinado está marcado."
    : "Seu toque e o ponto combinado.";
}

const estilos = StyleSheet.create({
  tela: { flexGrow: 1 },
  painel: { gap: 16 },
  painelBaixo: { gap: 12 },
  titulo: { letterSpacing: -0.3 },
  apoio: { marginTop: 6 },
  parado: { alignSelf: "flex-start", paddingHorizontal: 20 },
  botoes: { flexDirection: "row", gap: 10, marginTop: "auto" },
  botao: { flex: 1 },
  rodape: { marginTop: "auto" },
});
