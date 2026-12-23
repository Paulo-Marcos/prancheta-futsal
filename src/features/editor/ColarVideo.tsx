import { useRef, useState, type ComponentRef } from "react";
import type { TextInput } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { cores } from "@/compartilhado/tema/tema";
import { LIMITES } from "@/dominio/tatica/limites";
import {
  acharLinkDeVideo,
  montarVideo,
  SITES_DE_VIDEO,
  type Recusa,
  type Video,
} from "@/dominio/tatica/videos";

/** "YouTube, Instagram, Google Drive e Google Fotos". */
const enumerarSites = (ligacao: "e" | "ou") =>
  `${SITES_DE_VIDEO.slice(0, -1).join(", ")} ${ligacao} ${SITES_DE_VIDEO.at(-1)}`;

const POR_QUE: Record<Recusa, string> = {
  vazio: "Cole o link do vídeo.",
  "não é link": "Isto não é um link. Copie o link do vídeo e cole aqui.",
  site: `Este site não vale. Use ${enumerarSites("ou")}.`,
  destino: "Este link não abre um vídeo. Copie o link do próprio vídeo.",
  comprido: "Este link é comprido demais. No site, use Compartilhar e copie o link de lá.",
};

type Props = {
  /** Presente quando se muda um que já está na lista. */
  atual?: Video;
  /** Os que ficam: o mesmo vídeo não entra duas vezes. */
  outros: readonly Video[];
  aoPor: (video: Video) => void;
  aoFechar: () => void;
};

export function ColarVideo({ atual, outros, aoPor, aoFechar }: Props) {
  const [link, setLink] = useState(atual?.url ?? "");
  const [nome, setNome] = useState(atual?.nome ?? "");
  const [erro, setErro] = useState<string | null>(null);
  const campo = useRef<ComponentRef<typeof TextInput>>(null);
  // Não basta `autoFocus`: a folha anterior, ao sair, devolve o foco a quem a abriu.
  useFocoAoAbrir(campo, true);
  // Nasce debaixo do dedo que a pediu, com "Pôr vídeo" ali perto.
  const { ehEco } = useEcoDoToque(true);

  function por() {
    if (ehEco()) return;
    const lido = acharLinkDeVideo(link);
    const recusa =
      "recusa" in lido
        ? POR_QUE[lido.recusa]
        : outros.some(({ url }) => url === lido.url)
          ? "Este vídeo já está na lista."
          : null;
    setErro(recusa);
    if ("url" in lido && recusa === null) return aoPor(montarVideo(lido.url, nome));
    campo.current?.focus();
  }

  const titulo = atual ? "Mudar vídeo" : "Colar link de vídeo";
  return (
    <Gaveta titulo={titulo} comFechar aoFechar={aoFechar}>
      {erro === null && (
        <Texto tamanho={14} cor={cores.suave}>
          {`Vale ${enumerarSites("e")}.`}
        </Texto>
      )}
      <CampoDeTexto
        ref={campo}
        rotulo="Link do vídeo"
        placeholder="https://youtu.be/…"
        value={link}
        onChangeText={(novo) => {
          setLink(novo);
          setErro(null);
        }}
        onSubmitEditing={por}
        inputMode="url"
        autoCapitalize="none"
        autoCorrect={false}
        erro={erro}
      />
      <CampoDeTexto
        rotulo="Nome (opcional)"
        value={nome}
        onChangeText={setNome}
        onSubmitEditing={por}
        maxLength={LIMITES.nomeDoVideo}
      />
      <Botao aoTocar={por}>{atual ? "Mudar vídeo" : "Pôr vídeo"}</Botao>
    </Gaveta>
  );
}
