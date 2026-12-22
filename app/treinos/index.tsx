import { router } from "expo-router";
import Head from "expo-router/head";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { TelaDeTreinos } from "@/features/calendario/TelaDeTreinos";
import { useRelogio } from "@/features/calendario/useRelogio";
import { useTreinosGuardados } from "@/features/calendario/useTreinosGuardados";

export default function RotaDosTreinos() {
  const { leitura, tentarDeNovo } = useTreinosGuardados();
  const agora = useRelogio();
  return (
    <>
      <Head>
        <title>Treinos | Prancheta</title>
      </Head>
      <ComAbas aberta="treinos">
        <TelaDeTreinos
          leitura={leitura}
          agora={agora}
          aoTentar={tentarDeNovo}
          aoMarcar={(dia) => router.push({ pathname: "/treinos/novo", params: { dia } })}
        />
      </ComAbas>
    </>
  );
}
