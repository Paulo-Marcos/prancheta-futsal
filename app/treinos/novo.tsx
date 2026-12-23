import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TreinoNovo } from "@/features/calendario/TreinoNovo";
import { acharForaDaEscolha, juntarTaticas } from "@/features/exemplo/juntarTaticas";

export default function RotaDeMarcar() {
  const { dia } = useLocalSearchParams<{ dia?: string }>();
  const { leitura, lugar, marcas } = useTaticasGuardadas();
  return (
    <>
      <Head>
        <title>Marcar treino | Prancheta</title>
      </Head>
      <TreinoNovo
        dia={dia}
        taticas={juntarTaticas(leitura)}
        arquivadas={acharForaDaEscolha(marcas, Boolean(lugar?.equipe))}
        aoConcluir={(id) => router.replace(`/treinos/${id}`)}
      />
    </>
  );
}
