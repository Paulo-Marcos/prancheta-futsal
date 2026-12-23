import type { Href } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { useWindowDimensions, type TextInput } from "react-native";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Chips } from "@/compartilhado/controles/Chips";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import type { GuardaDoRascunho } from "@/compartilhado/lugar/useGuarda";
import { SISTEMAS, type Tatica } from "@/dominio/tatica/tatica";
import { limparLinha } from "@/dominio/tatica/textos";
import type { GrupoDeTipos } from "@/dominio/tatica/tipos";
import { LIMITES, NOME_ESCRITO } from "@/dominio/tatica/limites";
import { abrirVideos, CampoDeVideos, recuarDaFolha, type FolhaAberta } from "./CampoDeVideos";
import { EscolhaDeTipo } from "./EscolhaDeTipo";
import { Formulario, Grupo } from "./Formulario";
import { JanelasDaGravacao } from "@/compartilhado/gravacao/JanelasDaGravacao";
import { useGravacao, type Resultado } from "@/compartilhado/gravacao/useGravacao";

type Props = {
  tatica: Tatica;
  /** O que a pessoa já tinha mudado nela e não chegou à equipe: a edição continua daqui. */
  rascunho?: Tatica;
  /** Presente na equipe: cada mudança já fica no aparelho. */
  guarda?: GuardaDoRascunho<Tatica>;
  grupos: readonly GrupoDeTipos[];
  /** Diz se guardou. */
  aoCriarTipo: (tipo: string) => Promise<boolean>;
  volta?: { para: Href; nome: string };
  /** Diz se guardou. */
  aoSalvar: (tatica: Tatica) => Promise<boolean>;
  aoConcluir: () => void;
  /** Já abre a folha de vídeos: a pessoa veio de "+ Vídeo". */
  abrirNosVideos?: boolean;
  /** Na equipe, enquanto o banco não guarda vídeo: o campo não aparece. */
  semVideo?: boolean;
};

/** Abaixo disto, os cinco campos só cabem sem rolar com respiros menores. */
const ALTURA_CONFORTAVEL = 640;
const DUAS_LINHAS = 72;

const OPCOES_DE_SISTEMA = SISTEMAS.map((sistema) => ({ valor: sistema as string, nome: sistema }));

export function TelaDeDetalhes(props: Props) {
  const { tatica: original, rascunho, guarda, grupos, aoCriarTipo, volta } = props;
  const { aoSalvar, aoConcluir, abrirNosVideos = false, semVideo = false } = props;
  const campo = useRef<ComponentRef<typeof TextInput>>(null);
  const [tatica, setTatica] = useState(rascunho ?? original);
  const nome = limparLinha(tatica.nome);
  const mudou = rascunho !== undefined || JSON.stringify(tatica) !== JSON.stringify(original);
  const { videos = [] } = tatica;
  const [folha, setFolha] = useState(() =>
    abrirNosVideos && !semVideo ? abrirVideos(videos) : null,
  );
  // A folha fecha e "Salvar tática" aparece no lugar do botão dela.
  const { marcarMudanca, ehEco } = useEcoDoToque();
  const gravacao = useGravacao({
    valor: tatica,
    mudou,
    gravar,
    aoConcluir,
    recuar: folha ? () => mudarFolha(recuarDaFolha(folha)) : undefined,
    rascunho: guarda,
  });
  const baixa = useWindowDimensions().height < ALTURA_CONFORTAVEL;

  function mudarFolha(nova: FolhaAberta | null) {
    if (nova === null) marcarMudanca();
    setFolha(nova);
  }

  async function gravar(): Promise<Resultado> {
    if (!nome) {
      campo.current?.focus();
      return "falta";
    }
    const pronta = { ...tatica, nome, texto: tatica.texto?.trim() || undefined };
    return (await aoSalvar(pronta)) ? "guardou" : "recusou";
  }

  return (
    <>
      <Formulario
        titulo="Detalhes"
        volta={volta}
        acao={{
          nome: gravacao.salvando ? "Salvando…" : "Salvar tática",
          aoTocar: () => !ehEco() && gravacao.concluir(),
        }}
        apertado={baixa}
      >
        <CampoDeTexto
          ref={campo}
          rotulo="Nome"
          value={tatica.nome}
          onChangeText={(novo) => setTatica({ ...tatica, nome: novo })}
          maxLength={NOME_ESCRITO}
          erro={nome ? null : "Dê um nome à tática."}
        />
        <EscolhaDeTipo
          grupos={grupos}
          tipo={tatica.tipo}
          aoEscolher={(tipo) => setTatica((atual) => ({ ...atual, tipo }))}
          aoCriar={aoCriarTipo}
        />
        <Grupo nome="Sistema (opcional)">
          <Chips
            rotulo="Sistema (opcional)"
            opcoes={OPCOES_DE_SISTEMA}
            escolhida={tatica.sistema ?? null}
            aoEscolher={(sistema) => setTatica({ ...tatica, sistema })}
            aoDesmarcar={() => setTatica({ ...tatica, sistema: undefined })}
          />
        </Grupo>
        <CampoDeTexto
          rotulo="Orientação para a equipe"
          value={tatica.texto ?? ""}
          onChangeText={(texto) => setTatica({ ...tatica, texto: texto || undefined })}
          alto={baixa ? DUAS_LINHAS : 100}
          maxLength={LIMITES.orientacao}
        />
        {!semVideo && (
          <CampoDeVideos
            videos={videos}
            aoMudar={(novos) =>
              setTatica({ ...tatica, videos: novos.length > 0 ? novos : undefined })
            }
            folha={folha}
            aoMudarFolha={mudarFolha}
          />
        )}
      </Formulario>
      <JanelasDaGravacao
        gravacao={gravacao}
        perda={() => `As mudanças em ${original.nome} ainda não foram salvas.`}
      />
    </>
  );
}
