import Head from "expo-router/head";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { ConviteDeInstalar } from "@/features/instalar/ConviteDeInstalar";
import { TelaDeTaticas } from "@/features/taticas/TelaDeTaticas";

export default function Inicio() {
  return (
    <>
      <Head>
        <title>Táticas | Prancheta</title>
      </Head>
      <TelaDeTaticas
        equipe="Equipe de exemplo"
        taticas={TATICAS_DE_EXEMPLO}
        convite={<ConviteDeInstalar />}
      />
    </>
  );
}
