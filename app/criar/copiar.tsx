import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { TelaDeCopiar } from "@/features/editor/TelaDeCopiar";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";

export default function RotaDeCopiar() {
  const { nome } = useLocalSearchParams<{ nome?: string }>();
  return (
    <>
      <Head>
        <title>Copiar tática pronta | Prancheta</title>
      </Head>
      <TelaDeCopiar
        prontas={TATICAS_DE_EXEMPLO}
        volta={{ para: "/criar", nome: "Voltar para Criar tática" }}
        aoCopiar={({ id }) =>
          router.replace({ pathname: "/criar/quadra", params: { copiar: id, nome } })
        }
      />
    </>
  );
}
