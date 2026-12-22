import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { TelaDeDetalhes } from "@/features/editor/TelaDeDetalhes";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";

export default function RotaDosDetalhes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <TaticaPropria id={id} senao={<TelaNaoEncontrada />}>
      {(tatica, { grupos, criarTipo }) => (
        <>
          <Head>
            <title>{`Detalhes de ${tatica.nome} | Prancheta`}</title>
          </Head>
          <TelaDeDetalhes
            tatica={tatica}
            grupos={grupos}
            aoCriarTipo={criarTipo}
            volta={{ para: `/tatica/${id}`, nome: "Voltar para a tática" }}
            aoSalvar={taticasNoAparelho.guardar}
            aoConcluir={() => router.dismissTo(`/tatica/${id}`)}
          />
        </>
      )}
    </TaticaPropria>
  );
}
