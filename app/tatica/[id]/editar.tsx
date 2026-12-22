import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { TelaDoEditor } from "@/features/editor/TelaDoEditor";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";

export default function RotaDeEditar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <TaticaPropria id={id} senao={<TelaNaoEncontrada />}>
      {(tatica) => (
        <>
          <Head>
            <title>{`Editar ${tatica.nome} | Prancheta`}</title>
          </Head>
          <TelaDoEditor
            tatica={tatica}
            nova={false}
            volta={{ para: `/tatica/${id}`, nome: "Voltar para a tática" }}
            aoSalvar={taticasNoAparelho.guardar}
            aoConcluir={() => router.dismissTo(`/tatica/${id}`)}
          />
        </>
      )}
    </TaticaPropria>
  );
}
