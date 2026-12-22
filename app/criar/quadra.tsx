import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import type { Pedido } from "@/features/editor/comeco";
import { EditorDeNova } from "@/features/editor/EditorDeNova";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";

export default function RotaDaQuadraNova() {
  const pedido = useLocalSearchParams<Pedido>();
  return (
    <>
      <Head>
        <title>Nova tática | Prancheta</title>
      </Head>
      <EditorDeNova
        pedido={pedido}
        prontas={TATICAS_DE_EXEMPLO}
        aoConcluir={(id) => router.replace(`/tatica/${id}`)}
      />
    </>
  );
}
