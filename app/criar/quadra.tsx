import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { primeiro, type Pedido } from "@/features/editor/comeco";
import { EditorDeNova } from "@/features/editor/EditorDeNova";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { enderecarTatica } from "@/features/taticas/enderecarTatica";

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
        aoConcluir={(id) =>
          router.replace(enderecarTatica(id, { variante: primeiro(pedido.variante) }))
        }
      />
    </>
  );
}
