import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { TelaDoEditor } from "@/features/editor/TelaDoEditor";
import { enderecarTatica, type Origem } from "@/features/taticas/enderecarTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";

export default function RotaDeEditar() {
  const { id, variante, treino } = useLocalSearchParams<{ id: string } & Origem>();
  const daTatica = enderecarTatica(id, { variante, treino });
  return (
    <TaticaPropria id={id} emEdicao senao={<TelaNaoEncontrada />}>
      {(tatica) => (
        <>
          <Head>
            <title>{`Editar ${tatica.nome} | Prancheta`}</title>
          </Head>
          <TelaDoEditor
            tatica={tatica}
            nova={false}
            varianteInicial={variante}
            volta={{ para: daTatica, nome: "Voltar para a tática" }}
            aoSalvar={taticasNoAparelho.guardar}
            aoConcluir={() => router.dismissTo(daTatica)}
          />
        </>
      )}
    </TaticaPropria>
  );
}
