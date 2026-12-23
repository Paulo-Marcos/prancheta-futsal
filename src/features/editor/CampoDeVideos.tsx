import { Pressable, StyleSheet } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores } from "@/compartilhado/tema/tema";
import type { Video } from "@/dominio/tatica/videos";
import { ColarVideo } from "./ColarVideo";
import { FolhaDeVideos } from "./FolhaDeVideos";
import { Grupo } from "./Formulario";

/** Qual está aberta. Ao colar, `indice` é o do vídeo que se muda; sem ele, entra um novo. */
export type FolhaAberta = { em: "lista" } | { em: "colar"; indice?: number; daLista?: boolean };

/** Sem nenhum vídeo, a lista não teria o que mostrar: vai direto a colar. */
export const abrirVideos = (videos: readonly Video[]): FolhaAberta =>
  videos.length > 0 ? { em: "lista" } : { em: "colar" };

/** De colar se volta para onde se estava: a lista ou, com nulo, a tela. */
export const recuarDaFolha = (folha: FolhaAberta): FolhaAberta | null =>
  folha.em === "colar" && folha.daLista ? { em: "lista" } : null;

type Props = {
  videos: readonly Video[];
  aoMudar: (videos: readonly Video[]) => void;
  folha: FolhaAberta | null;
  aoMudarFolha: (folha: FolhaAberta | null) => void;
};

/** O campo de Detalhes e as folhas dele. Nada daqui é gravado: quem grava é "Salvar tática". */
export function CampoDeVideos({ videos, aoMudar, folha, aoMudarFolha }: Props) {
  const quantos = videos.length;

  function por(video: Video, indice = quantos) {
    aoMudar([...videos.slice(0, indice), video, ...videos.slice(indice + 1)]);
    aoMudarFolha(folha && recuarDaFolha(folha));
  }

  return (
    <Grupo nome="Vídeos (opcional)">
      <Pressable
        role="button"
        aria-label={quantos > 0 ? `Vídeos: ${quantos}. Mudar` : undefined}
        onPress={() => aoMudarFolha(abrirVideos(videos))}
        style={estilos.caixa}
      >
        <Icone nome="video" cor={cores.azul} tamanho={22} />
        <Texto tamanho={16} numberOfLines={1} style={estilos.valor}>
          {quantos === 0 ? "Colar link de vídeo" : quantos === 1 ? "1 vídeo" : `${quantos} vídeos`}
        </Texto>
        {quantos === 0 ? (
          <Icone nome="mais" cor={cores.azul} tamanho={20} />
        ) : (
          <Icone nome="abre" cor={cores.tinta} tamanho={20} espessura={2.4} />
        )}
      </Pressable>
      {folha?.em === "lista" && (
        <FolhaDeVideos
          videos={videos}
          aoTirar={(indice) => aoMudar(videos.filter((_, i) => i !== indice))}
          aoColar={(indice) => aoMudarFolha({ em: "colar", indice, daLista: true })}
          aoFechar={() => aoMudarFolha(null)}
        />
      )}
      {folha?.em === "colar" && (
        <ColarVideo
          atual={folha.indice === undefined ? undefined : videos[folha.indice]}
          outros={videos.filter((_, i) => i !== folha.indice)}
          aoPor={(video) => por(video, folha.indice)}
          aoFechar={() => aoMudarFolha(recuarDaFolha(folha))}
        />
      )}
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  caixa: {
    height: alturas.campo,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: cores.contorno,
    backgroundColor: cores.cartao,
  },
  valor: { flex: 1 },
});
