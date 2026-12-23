import Head from "expo-router/head";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { SobDemanda } from "@/features/equipe/SobDemanda";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";

export default function RotaDaEquipe() {
  if (!EQUIPE_LIGADA) return <TelaNaoEncontrada />;
  return (
    <>
      <Head>
        <title>Equipe | Prancheta</title>
      </Head>
      <ComAbas aberta="equipe">
        <SobDemanda>{({ TelaDeEquipe }) => <TelaDeEquipe />}</SobDemanda>
      </ComAbas>
    </>
  );
}
