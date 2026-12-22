import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { TelaDoEditor } from "@/features/editor/TelaDoEditor";
import { enderecarTatica, type Origem } from "@/features/taticas/enderecarTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";

export default function RotaDeEditar() {
  const { id, variante, treino } = useLocalSearchParams<{ id: string } & Origem>();
  const daTatica = enderecarTatica(id, { variante, treino });
  return (
    <TaticaPropria id={id} emEdicao senao={<TelaNaoEncontrada />}>
      {(tatica, { rascunho, nova, guardar, rascunhoDe }) => (
        <>
          <Head>
            <title>{`Editar ${tatica.nome} | Prancheta`}</title>
          </Head>
          <TelaDoEditor
            tatica={tatica}
            nova={nova}
            rascunho={rascunho}
            guarda={rascunhoDe(id)}
            varianteInicial={variante}
            volta={nova ? undefined : { para: daTatica, nome: "Voltar para a tática" }}
            aoSalvar={guardar}
            aoConcluir={() => router.dismissTo(daTatica)}
          />
        </>
      )}
    </TaticaPropria>
  );
}
