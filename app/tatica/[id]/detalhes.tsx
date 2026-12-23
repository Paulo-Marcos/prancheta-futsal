import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { TelaDeDetalhes } from "@/features/editor/TelaDeDetalhes";
import { enderecarTatica, type Abrir, type Origem } from "@/features/taticas/enderecarTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";

export default function RotaDosDetalhes() {
  const { id, variante, treino, abrir } = useLocalSearchParams<{ id: string } & Origem & Abrir>();
  const daTatica = enderecarTatica(id, { variante, treino });
  return (
    <TaticaPropria id={id} emEdicao senao={<TelaNaoEncontrada />}>
      {(tatica, { lugar, grupos, criarTipo, rascunho, novo, guardar, rascunhoDe }) => (
        <>
          <Head>
            <title>{`Detalhes de ${tatica.nome} | Prancheta`}</title>
          </Head>
          <TelaDeDetalhes
            tatica={tatica}
            abrirNosVideos={abrir === "videos"}
            semVideo={Boolean(lugar?.equipe)}
            rascunho={rascunho}
            guarda={rascunhoDe(id)}
            grupos={grupos}
            aoCriarTipo={criarTipo}
            volta={novo ? undefined : { para: daTatica, nome: "Voltar para a tática" }}
            aoSalvar={guardar}
            aoConcluir={() => router.dismissTo(daTatica)}
          />
        </>
      )}
    </TaticaPropria>
  );
}
