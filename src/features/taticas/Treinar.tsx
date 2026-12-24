import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ALTURA_DA_BARRA, BarrasDePasso } from "@/compartilhado/controles/BarrasDePasso";
import { Botao } from "@/compartilhado/controles/Botao";
import { Painel } from "@/compartilhado/controles/Painel";
import { PUXAVEL } from "@/compartilhado/controles/PainelLateral";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import type { Guia } from "@/compartilhado/guia";
import type { Marca } from "@/compartilhado/quadra/MarcaDoToque";
import type { MedidaDaQuadra } from "@/compartilhado/quadra/MolduraDaQuadra";
import { Quadra } from "@/compartilhado/quadra/Quadra";
import { alturas, cores } from "@/compartilhado/tema/tema";
import { tentarGuardar } from "@/compartilhado/tentarGuardar";
import { NOME_DA_POSICAO, type Desenho, type Posicao } from "@/dominio/jogada/jogada";
import { quadroApos } from "@/dominio/jogada/quadro";
import { conferirToque, type Resposta } from "@/dominio/jogada/treinarPosicao";
import type { Ponto } from "@/dominio/quadra/medidas";
import { Opcoes, type Estudo, type PropsDasOpcoes } from "./Opcoes";
import { PassosRespondidos, TituloDoResultado } from "./Resultado";
import { Selo } from "./Selo";
import { SemPassos } from "./SemPassos";
import { LUGAR_DO_TEXTO, TextoDoPasso } from "./TextoDoPasso";
import { useReproducao } from "./useReproducao";

type Props = PropsDasOpcoes & {
  medida: MedidaDaQuadra;
  /** Quanto o painel cresce sobre a sobra da quadra, para o texto. */
  folga: number;
  posicao: Posicao;
  /** Quem veio pelo teclado segue da mira na quadra. */
  comFoco: boolean;
  guia?: Guia;
  /** Leva ao passo em Aprender, com o foco junto se a pessoa usa o teclado. */
  aoRever: (passo: number, peloTeclado: boolean) => void;
};

type Tentativa = { toque: Ponto; semToque: boolean; resposta: Resposta };

/** O atleta diz para onde vai antes de ver: lembrar fixa mais do que assistir. */
export function Treinar({ medida, folga, comFoco, guia, aoRever, ...opcoes }: Props) {
  const { posicao, estudo } = opcoes;
  const { desenho } = opcoes.variante;
  const total = desenho.passos.length;
  const [respostas, setRespostas] = useState<boolean[]>([]);
  const [tentativa, setTentativa] = useState<Tentativa | null>(null);
  const [mirando, setMirando] = useState(false);
  const [falhaAoMarcar, setFalhaAoMarcar] = useState<string | null>(null);
  // Quem responde pelo teclado leva o foco junto: da quadra para Continuar e de volta.
  const { peloTeclado, largarTeclado, ouvir } = usePeloTeclado(comFoco);
  const { passo, tempo, irPara, deslizarAte, mostrarPasso } = useReproducao(total);
  const { marcarMudanca, ehEco } = useEcoDoToque(true);

  const feitos = tentativa ? respostas.length - 1 : respostas.length;
  const vendo = passo > feitos;
  const acabou = feitos === total;
  const lugar = quadroApos(desenho, feitos).pecas[posicao];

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

  /** Enquanto as peças ainda chegam, o ponto tocado valeria para um lugar que está mudando. */
  function responderNaQuadra(toque: Ponto) {
    if (tempo.get() === feitos) responder(toque);
  }

  function continuar() {
    if (ehEco()) return;
    setTentativa(null);
    deslizarAte(feitos + 1);
    marcarMudanca();
    if (feitos + 1 === total) guia?.aoAcabar();
  }

  function esquecerRespostas() {
    setTentativa(null);
    setRespostas([]);
    setFalhaAoMarcar(null);
  }

  async function marcarEstudo({ marcado, aoMarcar }: Estudo) {
    if (ehEco()) return;
    marcarMudanca();
    setFalhaAoMarcar(await tentarGuardar(() => aoMarcar(!marcado)));
  }

  function recomecar() {
    if (ehEco()) return;
    esquecerRespostas();
    deslizarAte(0);
    marcarMudanca();
  }

  function trocarDePosicao(nova: Posicao) {
    esquecerRespostas();
    deslizarAte(0);
    // A quadra que nasce agora não pode tirar o foco de dentro do painel de opções.
    largarTeclado();
    opcoes.aoEscolherPosicao(nova);
  }

  function trocarDeVariante(id: string) {
    esquecerRespostas();
    // É outro desenho: não há caminho por onde as peças voltarem.
    irPara(0);
    largarTeclado();
    opcoes.aoEscolherVariante(id);
  }

  // No fim os cartões tomam o lugar das barras: o painel fica com a mesma altura.
  const lugarDoTexto = LUGAR_DO_TEXTO + folga + (acabou ? ALTURA_DA_BARRA - alturas.toque : 0);
  const marca = tentativa && marcaDe(desenho, feitos + 1, posicao, tentativa);
  const explicacao = tentativa && guia?.explicar(tentativa.resposta, tentativa.semToque);
  const quemSou = `Você é ${posicao}, ${NOME_DA_POSICAO[posicao]}.`;

  const quadra = (
    <Quadra
      medida={medida}
      coberto={acabou && guia ? 0 : folga}
      desenho={desenho}
      passo={passo}
      tempo={tempo}
      voce={posicao}
      comSetas={vendo}
      marca={marca}
      rotulo={tentativa ? `${quemSou} ${descreverMarca(marca)}` : quemSou}
      toque={
        tentativa || acabou || !lugar
          ? undefined
          : {
              aoTocar: responderNaQuadra,
              inicioDaMira: lugar,
              aoMirar: setMirando,
              comFoco: peloTeclado,
            }
      }
    />
  );

  if (acabou && guia) {
    return (
      <View style={estilos.tela} {...ouvir}>
        {quadra}
        <Painel testID="painel-branco">{guia.fim(peloTeclado)}</Painel>
      </View>
    );
  }
  return (
    <View style={estilos.tela} {...ouvir}>
      {quadra}
      <Painel
        testID="painel-branco"
        // Com a resposta na tela não há aba, nem o que puxar.
        {...(!tentativa && !guia && opcoes.painel.arrastos.superficie)}
        style={[PUXAVEL, { marginTop: -folga }]}
      >
        {!acabou && <BarrasDePasso total={total} feitos={respostas.length} />}
        <View
          testID="lugar-do-texto"
          style={[estilos.linha, total > 0 && { height: lugarDoTexto }]}
        >
          {total === 0 ? (
            <SemPassos
              titulo="Ainda não há o que treinar"
              texto="Esta variante só tem a posição inicial."
            />
          ) : (
            <View aria-live="polite" style={estilos.fala}>
              {acabou ? (
                <TituloDoResultado respostas={respostas} falha={falhaAoMarcar} />
              ) : tentativa ? (
                <View style={estilos.resposta}>
                  <Selo resposta={tentativa.resposta} />
                  <TextoDoPasso>{explicacao ?? desenho.passos[feitos]!.texto}</TextoDoPasso>
                </View>
              ) : (
                <Pergunta
                  passo={`Passo ${feitos + 1} de ${total}`}
                  apoio={guia?.pergunta}
                  mirando={mirando}
                />
              )}
            </View>
          )}
          {!tentativa && !guia && (
            <View style={acabou && total > 0 && estilos.abaNoMeio}>
              <Opcoes
                {...opcoes}
                aoEscolherPosicao={trocarDePosicao}
                aoEscolherVariante={trocarDeVariante}
              />
            </View>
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
              {feitos + 1 === total && !guia ? "Ver resultado" : "Continuar"}
            </Botao>
          </View>
        ) : !acabou ? (
          <Botao tipo="secundario" aoTocar={() => lugar && responder(lugar, true)}>
            Fico parado
          </Botao>
        ) : (
          total > 0 && (
            <>
              <PassosRespondidos
                respostas={respostas}
                aoRever={(escolhido) => !ehEco() && aoRever(escolhido, peloTeclado)}
                comFoco={peloTeclado}
              />
              <View style={estilos.botoes}>
                <Botao
                  tipo={estudo && "secundario"}
                  aoTocar={recomecar}
                  style={[estilos.botao, estilos.justo]}
                >
                  Treinar de novo
                </Botao>
                {estudo && (
                  <Botao
                    tipo={estudo.marcado ? "feito" : "principal"}
                    icone={estudo.marcado ? "certo" : undefined}
                    ligado={estudo.marcado}
                    aoTocar={() => void marcarEstudo(estudo)}
                    style={[estilos.botao, estilos.justo]}
                  >
                    Já estudei
                  </Botao>
                )}
              </View>
            </>
          )
        )}
      </Painel>
    </View>
  );
}

type PropsDaPergunta = { passo: string; apoio?: string; mirando: boolean };

function Pergunta({ passo, apoio = "Toque no ponto da quadra.", mirando }: PropsDaPergunta) {
  return (
    <>
      <Texto tamanho={14} peso={700} cor={cores.suave}>
        {passo}
      </Texto>
      <Texto role="heading" aria-level={2} tamanho={22} peso={800} style={estilos.titulo}>
        Para onde você vai?
      </Texto>
      <Texto cor={cores.suave} style={estilos.apoio}>
        {mirando ? "Mova a mira com as setas e confirme com Enter." : apoio}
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
  linha: { flexDirection: "row" },
  fala: { flex: 1 },
  // Com os cartões embaixo o lugar é mais baixo que a aba: ela passa dele por igual, em cima e embaixo.
  abaNoMeio: { alignSelf: "center" },
  resposta: { flex: 1, gap: 6 },
  titulo: { letterSpacing: -0.3 },
  apoio: { marginTop: 2 },
  botoes: { flexDirection: "row", gap: 10 },
  botao: { flex: 1 },
  justo: { paddingHorizontal: 8 },
});
