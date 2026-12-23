import { router, type Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { LinhaDaGaveta } from "@/compartilhado/controles/Gaveta";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Interruptor } from "@/compartilhado/controles/Interruptor";
import { NaoGuardou } from "@/compartilhado/controles/NaoGuardou";
import { PainelLateral, PUXAVEL } from "@/compartilhado/controles/PainelLateral";
import { Letra, SeletorDePosicao } from "@/compartilhado/controles/SeletorDePosicao";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { LARGURA_DO_PAINEL } from "@/compartilhado/controles/usePainelLateral";
import { BotaoDeQuemEstudou, FolhaDeQuemEstudou } from "@/compartilhado/lugar/pecas";
import type { Turma } from "@/compartilhado/lugar/QuemEstudou";
import { cores } from "@/compartilhado/tema/tema";
import { tentarGuardar } from "@/compartilhado/tentarGuardar";
import { NOME_DA_POSICAO, type Posicao, type Variante } from "@/dominio/jogada/jogada";
import type { Tatica } from "@/dominio/tatica/tatica";
import { FolhaDeCompartilhar } from "./compartilhar/FolhaDeCompartilhar";
import { enderecarTatica, type Origem } from "./enderecarTatica";
import { FolhaDoArquivo, type Arquivo } from "./FolhaDoArquivo";
import type { usePainelDeOpcoes } from "./usePainelDeOpcoes";

export type PropsDasOpcoes = {
  painel: ReturnType<typeof usePainelDeOpcoes>;
  tatica: Tatica;
  variante: Variante;
  aoEscolherVariante: (id: string) => void;
  /** Nula enquanto o app lê qual é a da pessoa. */
  posicao: Posicao | null;
  aoEscolherPosicao: (posicao: Posicao) => void;
  /** A pessoa criou esta tática e pode mudá-la. As de exemplo só se copiam. */
  editavel: boolean;
  /** Falso para quem só vê: sem onde pôr a cópia, não há o que copiar. */
  podeCopiar?: boolean;
  /** Presente na que é só deste celular, para quem pode pôr táticas numa equipe. */
  aoLevar?: () => void;
  origem?: Origem;
  /** Ausente na que chegou por link: só se marca a que está na lista. */
  estudo?: Estudo;
  /** Também ausente nela. */
  arquivo?: Arquivo;
  /** Presente na que chegou por link: antes de ser da pessoa, só se guarda. */
  guardar?: { aoTocar: () => void; comoCopia: boolean };
};

/** O "Já estudei" desta tática, que vale para todas as variantes dela. */
export type Estudo = {
  marcado: boolean;
  /** Diz se guardou. */
  aoMarcar: (marcado: boolean) => Promise<boolean>;
  /** Presente para quem cuida da equipe. */
  turma?: Turma;
};

type Props = PropsDasOpcoes & {
  /** Uma ação leva a outro lugar, e esta tela fica atrás: o que ela fazia sozinha para. */
  aoSair?: () => void;
};

const LARGURA_DA_ABA = 72;
const RESPIRO = { painel: 20, texto: 8 };
const ENTRE_ACOES = 8;
/** Quanto a aba tira da largura do texto ao lado dela. */
export const ESPACO_DA_ABA = LARGURA_DA_ABA - RESPIRO.painel + RESPIRO.texto;

/** A aba na borda e o painel que ela abre. O que se escolhe vale na hora, com o painel aberto. */
export function Opcoes({ aoSair, ...props }: Props) {
  const { painel, tatica, variante, aoEscolherVariante, posicao, aoEscolherPosicao } = props;
  const { editavel, arquivo, estudo } = props;
  const [compartilhando, setCompartilhando] = useState(false);
  const [vendoQuem, setVendoQuem] = useState(false);

  function sair() {
    painel.sumir();
    aoSair?.();
  }

  /** A tática deixou a lista: a tela solta a saída, que as folhas seguravam, e vai embora. */
  function irEmbora() {
    sair();
    painel.soltar();
    arquivo?.aoConcluir();
  }

  return (
    <>
      <View {...painel.arrastos.puxador} testID="aba-de-opcoes" style={[estilos.aba, PUXAVEL]}>
        <Pressable
          role="button"
          aria-label={posicao ? `Opções. Você é ${posicao}, ${NOME_DA_POSICAO[posicao]}` : "Opções"}
          aria-expanded={painel.aberto}
          onPress={painel.abrir}
          style={estilos.botaoDaAba}
        >
          <View style={estilos.sinais}>
            <Icone nome="filtro" cor={cores.cartao} />
            <Letra posicao={posicao} tamanho={26} marcada={posicao !== null} noEscuro />
          </View>
          <Texto tamanho={14} peso={700} cor={cores.cartao} style={estilos.nomeDaAba}>
            Opções
          </Texto>
        </Pressable>
      </View>
      <PainelLateral
        titulo="Opções"
        {...(arquivo?.arquivada && { etiqueta: "Arquivada", nome: "Opções. Tática arquivada" })}
        painel={painel}
        espaco={14}
        porCima={
          arquivo &&
          painel.folha && (
            <FolhaDoArquivo
              nome={tatica.nome}
              minha={editavel}
              arquivo={{ ...arquivo, aoConcluir: irEmbora }}
              folha={painel.folha}
              aoMudarFolha={painel.mudarFolha}
            />
          )
        }
      >
        <Secao titulo="Eu sou">
          <SeletorDePosicao escolhida={posicao} aoEscolher={aoEscolherPosicao} />
        </Secao>
        {tatica.variantes.length > 1 && (
          <Secao titulo="Variante">
            <EscolhaDeVariante
              variantes={tatica.variantes}
              escolhida={variante.id}
              aoEscolher={aoEscolherVariante}
            />
          </Secao>
        )}
        <Acoes
          {...props}
          aoSair={sair}
          aoCompartilhar={() => setCompartilhando(true)}
          aoVerQuemEstudou={() => setVendoQuem(true)}
        />
      </PainelLateral>
      {compartilhando && (
        <FolhaDeCompartilhar tatica={tatica} aoFechar={() => setCompartilhando(false)} />
      )}
      {vendoQuem && estudo?.turma && (
        <FolhaDeQuemEstudou turma={estudo.turma} aoFechar={() => setVendoQuem(false)} />
      )}
    </>
  );
}

type AcoesProps = Pick<
  PropsDasOpcoes,
  | "painel"
  | "tatica"
  | "editavel"
  | "podeCopiar"
  | "aoLevar"
  | "origem"
  | "estudo"
  | "arquivo"
  | "guardar"
> & {
  /** Fecha o painel, porque a ação leva a outro lugar. */
  aoSair: () => void;
  aoCompartilhar: () => void;
  aoVerQuemEstudou: () => void;
};

function Acoes(props: AcoesProps) {
  const { painel, tatica, editavel, podeCopiar = true, aoLevar, origem } = props;
  const { estudo, arquivo, guardar, aoSair, aoCompartilhar, aoVerQuemEstudou } = props;
  const [falha, setFalha] = useState<string | null>(null);
  // "Arquivar" e "Desarquivar" nascem um no lugar do outro.
  const { marcarMudanca, ehEco } = useEcoDoToque();

  async function perguntar({ aoConferirUso }: Arquivo) {
    if (ehEco()) return;
    marcarMudanca();
    painel.mudarFolha({ pergunta: "arquivar", uso: await aoConferirUso(), falha: null });
  }

  async function desarquivar({ aoArquivar }: Arquivo) {
    if (ehEco()) return;
    marcarMudanca();
    setFalha(await tentarGuardar(() => aoArquivar(false)));
  }

  const sairPara = (acao: () => void) => () => {
    aoSair();
    acao();
  };
  const irPara = (destino: Href) => sairPara(() => router.push(destino));
  if (guardar) {
    return (
      <View style={estilos.acoes}>
        <LinhaDaGaveta
          icone="baixar"
          nome={guardar.comoCopia ? "Guardar como cópia" : "Guardar"}
          apoio={guardar.comoCopia ? "A sua continua igual" : "Ela entra na sua lista"}
          aoTocar={sairPara(guardar.aoTocar)}
        />
      </View>
    );
  }
  return (
    <View style={estilos.acoes}>
      {estudo && <ChaveDoEstudo {...estudo} aoVerQuem={sairPara(aoVerQuemEstudou)} />}
      <NaoGuardou falha={falha} />
      <View testID="acoes-da-tatica" style={estilos.grade}>
        <Acao icone="compartilhar" nome="Compartilhar" aoTocar={sairPara(aoCompartilhar)} />
        {editavel ? (
          <>
            <Acao
              icone="curva"
              nome="Editar"
              aoTocar={irPara(enderecarTatica(tatica.id, origem, "/editar"))}
            />
            <Acao
              icone="linhas"
              nome="Detalhes"
              aoTocar={irPara(enderecarTatica(tatica.id, origem, "/detalhes"))}
            />
          </>
        ) : (
          podeCopiar && (
            <Acao
              icone="lapis"
              nome="Editar cópia"
              aoTocar={irPara({
                pathname: "/criar/quadra",
                params: { copiar: tatica.id, variante: origem?.variante },
              })}
            />
          )
        )}
        {arquivo &&
          (arquivo.arquivada ? (
            <Acao
              icone="desarquivar"
              nome="Desarquivar"
              aoTocar={() => void desarquivar(arquivo)}
            />
          ) : (
            <Acao icone="arquivar" nome="Arquivar" aoTocar={() => void perguntar(arquivo)} />
          ))}
        {aoLevar && (
          <Acao icone="gente" nome="Levar para a equipe" larga aoTocar={sairPara(aoLevar)} />
        )}
      </View>
    </View>
  );
}

type ChaveProps = Estudo & { aoVerQuem: () => void };

function ChaveDoEstudo({ marcado, aoMarcar, turma, aoVerQuem }: ChaveProps) {
  const [falha, setFalha] = useState<string | null>(null);
  const trocar = async () => setFalha(await tentarGuardar(() => aoMarcar(!marcado)));
  return (
    <View>
      <View style={estilos.estudo}>
        <View style={!turma && estilos.chave}>
          <Interruptor nome="Já estudei" ligado={marcado} aoTocar={() => void trocar()} />
        </View>
        {turma && <BotaoDeQuemEstudou turma={turma} aoTocar={aoVerQuem} />}
      </View>
      <NaoGuardou falha={falha} />
    </View>
  );
}

type AcaoProps = {
  icone: NomeDeIcone;
  nome: string;
  aoTocar: () => void;
  /** Ocupa a linha: o nome não cabe na metade. */
  larga?: boolean;
};

function Acao({ icone, nome, aoTocar, larga = false }: AcaoProps) {
  return (
    <Pressable
      role="button"
      onPress={aoTocar}
      style={({ pressed }) => [
        estilos.acao,
        larga && estilos.larga,
        pressed && estilos.pressionada,
      ]}
    >
      <Icone nome={icone} cor={cores.azul} tamanho={20} />
      <Texto tamanho={14} peso={700} cor={cores.azul} numberOfLines={1}>
        {nome}
      </Texto>
    </Pressable>
  );
}

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={estilos.secao}>
      <Texto tamanho={14} peso={700} cor={cores.suave}>
        {titulo}
      </Texto>
      {children}
    </View>
  );
}

type EscolhaProps = {
  variantes: readonly Variante[];
  escolhida: string;
  aoEscolher: (id: string) => void;
};

function EscolhaDeVariante({ variantes, escolhida, aoEscolher }: EscolhaProps) {
  const opcao = useOpcoesPorTeclado({
    valores: variantes.map(({ id }) => id),
    escolhido: escolhida,
    aoEscolher,
  });
  return (
    <View role="radiogroup" aria-label="Variante" style={estilos.secao}>
      {variantes.map(({ id, nome, quandoUsar }, i) => (
        <Pressable
          key={id}
          {...opcao(i)}
          role="radio"
          aria-checked={id === escolhida}
          aria-label={quandoUsar ? `${nome}. ${quandoUsar}` : nome}
          style={[estilos.variante, id === escolhida && estilos.marcada]}
        >
          <Texto tamanho={16} peso={700}>
            {nome}
          </Texto>
          {quandoUsar !== "" && (
            <Texto tamanho={14} cor={cores.suave} style={estilos.quandoUsar}>
              {quandoUsar}
            </Texto>
          )}
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  // Cola na borda da tela, passando pelo respiro do painel.
  aba: { alignSelf: "flex-start", marginRight: -RESPIRO.painel, marginLeft: RESPIRO.texto },
  botaoDaAba: {
    width: LARGURA_DA_ABA,
    minHeight: 64,
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    backgroundColor: cores.marinho,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  sinais: { flexDirection: "row", alignItems: "center", gap: 6 },
  nomeDaAba: { lineHeight: 16 },
  secao: { gap: 8 },
  variante: {
    minHeight: 64,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
    justifyContent: "center",
  },
  marcada: { borderColor: cores.azul, backgroundColor: cores.azulClaro },
  quandoUsar: { lineHeight: 18.9 },
  acoes: {
    marginTop: "auto",
    paddingTop: 8,
    gap: ENTRE_ACOES,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  grade: { flexDirection: "row", flexWrap: "wrap", gap: ENTRE_ACOES },
  // Duas por linha, e a que sobra fica do mesmo tamanho.
  acao: {
    width: (LARGURA_DO_PAINEL - 2 * RESPIRO.painel - ENTRE_ACOES) / 2,
    minHeight: 48,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  larga: { width: "100%", justifyContent: "center" },
  pressionada: { opacity: 0.6 },
  estudo: { flexDirection: "row", alignItems: "center", gap: 12 },
  chave: { flexGrow: 1 },
});
