import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TreinoNovo } from "@/features/calendario/TreinoNovo";
import { juntarTaticas } from "@/features/exemplo/juntarTaticas";

export default function RotaDeMarcar() {
  const { dia } = useLocalSearchParams<{ dia?: string }>();
  const { leitura } = useTaticasGuardadas();
  return (
    <>
      <Head>
        <title>Marcar treino | Prancheta</title>
      </Head>
      <TreinoNovo
        dia={dia}
        taticas={juntarTaticas(leitura)}
        aoConcluir={(id) => router.replace(`/treinos/${id}`)}
      />
    </>
  );
}
