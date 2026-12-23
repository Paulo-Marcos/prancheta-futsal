import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { TelaDeDetalhes } from "@/features/editor/TelaDeDetalhes";
import { enderecarTatica, type Origem } from "@/features/taticas/enderecarTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";

export default function RotaDosDetalhes() {
  const { id, variante, treino } = useLocalSearchParams<{ id: string } & Origem>();
  const daTatica = enderecarTatica(id, { variante, treino });
  return (
    <TaticaPropria id={id} emEdicao senao={<TelaNaoEncontrada />}>
      {(tatica, { grupos, criarTipo, rascunho, novo, guardar, rascunhoDe }) => (
        <>
          <Head>
            <title>{`Detalhes de ${tatica.nome} | Prancheta`}</title>
          </Head>
          <TelaDeDetalhes
            tatica={tatica}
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
