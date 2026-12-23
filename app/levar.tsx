import { useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { SobDemanda } from "@/features/equipe/SobDemanda";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";

export default function RotaDeLevar() {
  const { equipe, tatica } = useLocalSearchParams<{ equipe?: string; tatica?: string }>();
  if (!EQUIPE_LIGADA) return <TelaNaoEncontrada />;
  return (
    <>
      <Head>
        <title>Levar para a equipe | Prancheta</title>
      </Head>
      <SobDemanda>
        {({ TelaDeLevar }) => <TelaDeLevar equipeId={equipe} taticaId={tatica} />}
      </SobDemanda>
    </>
  );
}
