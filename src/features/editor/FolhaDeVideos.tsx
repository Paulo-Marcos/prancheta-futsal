import { useEffect, useRef, type ComponentRef } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { alturas, cores } from "@/compartilhado/tema/tema";
import { LIMITES } from "@/dominio/tatica/limites";
import { nomearVideo, siteDoVideo, type Video } from "@/dominio/tatica/videos";

type Props = {
  videos: readonly Video[];
  aoTirar: (indice: number) => void;
  /** Com o índice, muda aquele; sem ele, cola um novo. */
  aoColar: (indice?: number) => void;
  aoFechar: () => void;
};

export function FolhaDeVideos({ videos, aoTirar, aoColar, aoFechar }: Props) {
  const colar = useRef<ComponentRef<typeof View>>(null);
  const tirou = useRef(false);
  // Nasce debaixo do dedo, e a cada vídeo que sai os outros sobem para o lugar dele.
  const { marcarMudanca, ehEco } = useEcoDoToque(true);

  function tirar(indice: number) {
    if (ehEco()) return;
    marcarMudanca();
    tirou.current = true;
    aoTirar(indice);
  }

  // O botão tocado sai da folha, e o foco cairia na página. Com cinco vídeos, só agora existe este.
  useEffect(() => {
    if (tirou.current) colar.current?.focus();
    tirou.current = false;
  }, [videos]);

  return (
    <Gaveta titulo="Vídeos" comFechar aoFechar={aoFechar}>
      {videos.length > 0 ? (
        <View role="list" aria-label="Vídeos" style={estilos.lista}>
          {videos.map((video, i) => {
            const nome = nomearVideo(video, i);
            return (
              <View key={video.url} role="listitem" style={estilos.linha}>
                <View style={estilos.textos}>
                  <Texto tamanho={16} peso={700} numberOfLines={1}>
                    {nome}
                  </Texto>
                  <Texto tamanho={14} cor={cores.suave}>
                    {siteDoVideo(video)}
                  </Texto>
                </View>
                <Acao
                  icone="lapis"
                  rotulo={`Mudar ${nome}`}
                  aoTocar={() => !ehEco() && aoColar(i)}
                />
                <Acao icone="fechar" rotulo={`Tirar ${nome}`} aoTocar={() => tirar(i)} />
              </View>
            );
          })}
        </View>
      ) : (
        <Texto cor={cores.suave}>Nenhum vídeo nesta tática.</Texto>
      )}
      {videos.length < LIMITES.videos ? (
        <Botao ref={colar} icone="mais" aoTocar={() => !ehEco() && aoColar()}>
          Colar link de vídeo
        </Botao>
      ) : (
        <Texto tamanho={14} peso={600} cor={cores.suave}>
          {`Cabem ${LIMITES.videos} vídeos por tática. Tire um para pôr outro.`}
        </Texto>
      )}
    </Gaveta>
  );
}

type AcaoProps = { icone: NomeDeIcone; rotulo: string; aoTocar: () => void };

function Acao({ icone, rotulo, aoTocar }: AcaoProps) {
  return (
    <Pressable role="button" aria-label={rotulo} onPress={aoTocar} style={estilos.acao}>
      <Icone nome={icone} cor={cores.azul} tamanho={22} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: 8 },
  linha: {
    minHeight: 60,
    paddingVertical: 6,
    paddingLeft: 14,
    paddingRight: 4,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: cores.linha,
    flexDirection: "row",
    alignItems: "center",
  },
  textos: { flex: 1 },
  acao: {
    width: alturas.toque,
    height: alturas.toque,
    alignItems: "center",
    justifyContent: "center",
  },
});
