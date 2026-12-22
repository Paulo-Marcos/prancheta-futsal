import Head from "expo-router/head";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { AvisoDeLeitura } from "@/features/editor/AvisoDeLeitura";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { ConviteDeInstalar } from "@/features/instalar/ConviteDeInstalar";
import { TelaDeTaticas } from "@/features/taticas/TelaDeTaticas";

export default function Inicio() {
  const { leitura, tentarDeNovo } = useTaticasGuardadas();
  const proprias = typeof leitura === "string" ? [] : leitura.taticas;
  return (
    <>
      <Head>
        <title>Táticas | Prancheta</title>
      </Head>
      <ComAbas aberta="taticas">
        <TelaDeTaticas
          equipe="Equipe de exemplo"
          taticas={[...proprias, ...TATICAS_DE_EXEMPLO]}
          convite={
            <>
              <AvisoDeLeitura leitura={leitura} aoTentar={tentarDeNovo} />
              <ConviteDeInstalar />
            </>
          }
        />
      </ComAbas>
    </>
  );
}
