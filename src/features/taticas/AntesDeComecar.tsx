import { Link } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { cores } from "@/compartilhado/tema/tema";
import { nomearVideo, siteDoVideo, type Video } from "@/dominio/tatica/videos";

type Props = {
  /** Vazia quando não há. */
  orientacao: string;
  videos: readonly Video[];
  /** Presente para quem pode mudar a tática. */
  mudar?: { nome: string; aoTocar: () => void };
  aoFechar: () => void;
};

/** O que a pessoa lê e vê antes de estudar os passos. */
export function AntesDeComecar({ orientacao, videos, mudar, aoFechar }: Props) {
  // A folha cobre o botão que a abriu: o segundo toque sairia do app por um vídeo que ninguém escolheu.
  const { ehEco } = useEcoDoToque(true);
  return (
    <Gaveta titulo="Antes de começar" comFechar aoFechar={aoFechar}>
      {orientacao !== "" && (
        <View>
          <Texto tamanho={14} peso={700} cor={cores.suave}>
            Orientação para a equipe
          </Texto>
          <Texto tamanho={16} style={estilos.orientacao}>
            {orientacao}
          </Texto>
        </View>
      )}
      {videos.length > 0 && (
        <View role="list" aria-label="Vídeos" style={estilos.videos}>
          {videos.map((video, i) => (
            <View key={video.url} role="listitem">
              <CartaoDoVideo video={video} nome={nomearVideo(video, i)} ehEco={ehEco} />
            </View>
          ))}
        </View>
      )}
      {mudar && (
        <Botao tipo="secundario" icone="lapis" aoTocar={() => !ehEco() && mudar.aoTocar()}>
          {mudar.nome}
        </Botao>
      )}
    </Gaveta>
  );
}

/** Na web, o Pressable perde o `target` que o Link lhe passa: só chega por aqui, e os tipos não o conhecem. */
const EM_OUTRA_ABA = { hrefAttrs: { target: "_blank", rel: "noopener noreferrer" } } as object;

type CartaoProps = { video: Video; nome: string; ehEco: () => boolean };

/**
 * Só um link, sem tocador nem miniatura: antes do toque, o site não fica sabendo de quem abriu a tática. A aba
 * nova não enxerga esta, nem de onde veio.
 */
function CartaoDoVideo({ video, nome, ehEco }: CartaoProps) {
  return (
    <Link href={video.url as `https://${string}`} asChild>
      <Pressable
        {...EM_OUTRA_ABA}
        onPress={(evento) => {
          if (ehEco()) evento.preventDefault();
        }}
        style={estilos.cartao}
      >
        <View style={estilos.quadro}>
          <Icone nome="video" cor={cores.cartao} />
        </View>
        <View style={estilos.textos}>
          <Texto tamanho={16} peso={700} numberOfLines={1}>
            {nome}
          </Texto>
          <Texto tamanho={14} cor={cores.suave}>
            {`Abre no ${siteDoVideo(video)}`}
          </Texto>
        </View>
        <Icone nome="fora" cor={cores.azul} tamanho={20} />
      </Pressable>
    </Link>
  );
}

const estilos = StyleSheet.create({
  orientacao: { marginTop: 2, lineHeight: 23.2 },
  videos: { gap: 8 },
  cartao: {
    minHeight: 64,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  quadro: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: cores.marinho,
    alignItems: "center",
    justifyContent: "center",
  },
  textos: { flex: 1 },
});
