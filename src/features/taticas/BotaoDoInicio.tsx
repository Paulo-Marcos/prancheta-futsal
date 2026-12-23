import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { useVoltarFecha } from "@/compartilhado/gravacao/useVoltarFecha";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { limparTexto } from "@/dominio/tatica/textos";
import { AntesDeComecar } from "./AntesDeComecar";
import { enderecarTatica, type Origem } from "./enderecarTatica";

const NOMES = { video: "Vídeo", dicas: "Dicas", por: "Vídeo" } as const;
const ICONES: Record<Inicio, NomeDeIcone> = { video: "video", dicas: "linhas", por: "mais" };
export type Inicio = keyof typeof NOMES;

/** O que há para ver antes do primeiro passo. "por" é o convite a pôr, para quem pode. */
export function escolherInicio(tatica: Tatica, podePor: boolean): Inicio | null {
  if (tatica.videos?.length) return "video";
  if (lerOrientacao(tatica)) return "dicas";
  return podePor ? "por" : null;
}

const lerOrientacao = ({ texto = "" }: Tatica) => limparTexto(texto).trim();

const LARGURA = 56;
/** Quanto ele passa da largura de "Voltar um passo", que fica no mesmo lugar nos outros passos. */
export const A_MAIS_NO_INICIO = LARGURA - alturas.botao;

type Props = {
  mostra: Inicio;
  tatica: Tatica;
  editavel: boolean;
  semVideo: boolean;
  origem?: Origem;
};

export function BotaoDoInicio({ mostra, tatica, editavel, semVideo, origem }: Props) {
  const [aberta, setAberta] = useState(false);
  // Nasce onde estava "Voltar um passo": o segundo toque de quem voltou ao início cai nele.
  const { ehEco } = useEcoDoToque(true);
  const fechar = () => setAberta(false);
  useVoltarFecha(aberta, fechar);
  const { videos = [] } = tatica;
  const orientacao = lerOrientacao(tatica);

  function tocar() {
    if (ehEco()) return;
    if (mostra !== "por") return setAberta(true);
    router.push(enderecarTatica(tatica.id, { ...origem, abrir: "videos" }, "/detalhes"));
  }

  function mudar() {
    fechar();
    router.push(enderecarTatica(tatica.id, origem, "/detalhes"));
  }

  return (
    <>
      <Pressable
        role="button"
        aria-label={dizerOQueHa(videos.length, orientacao !== "")}
        onPress={tocar}
        style={({ pressed }) => [
          estilos.botao,
          mostra === "por" ? estilos.convite : estilos.cheio,
          pressed && estilos.pressionado,
        ]}
      >
        <Icone nome={ICONES[mostra]} cor={cores.azul} tamanho={21} />
        <Texto tamanho={13} peso={700} cor={cores.azul} numberOfLines={1} style={estilos.nome}>
          {NOMES[mostra]}
        </Texto>
      </Pressable>
      {aberta && (
        <AntesDeComecar
          orientacao={orientacao}
          videos={videos}
          mudar={
            editavel
              ? {
                  nome: semVideo ? "Mudar orientação" : "Mudar vídeos e orientação",
                  aoTocar: mudar,
                }
              : undefined
          }
          aoFechar={fechar}
        />
      )}
    </>
  );
}

/** Traz a palavra que está no botão, para quem o chama pela voz. */
function dizerOQueHa(videos: number, temOrientacao: boolean): string {
  if (videos === 0) return temOrientacao ? "Dicas. Ver a orientação" : "Pôr vídeo ou orientação";
  const quais = videos === 1 ? "vídeo" : `${videos} vídeos`;
  if (!temOrientacao) return `Ver ${quais}`;
  return videos === 1 ? "Ver o vídeo e a orientação" : `Ver ${quais} e a orientação`;
}

const estilos = StyleSheet.create({
  botao: {
    width: LARGURA,
    height: alturas.botao,
    borderRadius: raios.botao,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
  },
  cheio: { backgroundColor: cores.azulClaro, borderColor: cores.azulClaro },
  convite: { backgroundColor: cores.cartao, borderColor: cores.linha },
  nome: { lineHeight: 16 },
  pressionado: { opacity: 0.8 },
});
