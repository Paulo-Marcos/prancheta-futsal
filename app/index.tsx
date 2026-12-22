import Head from "expo-router/head";
import { useEffect } from "react";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { AvisoDeLeitura } from "@/features/editor/AvisoDeLeitura";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { ConviteDeInstalar } from "@/features/instalar/ConviteDeInstalar";
import { TelaDeTaticas } from "@/features/taticas/TelaDeTaticas";
import { mostrarOsCartoes } from "@/infraestrutura/aparelho/arquivadasNaAbertura";

export default function Inicio() {
  const { leitura, marcas, tentarDeNovo } = useTaticasGuardadas();
  useEffect(() => {
    if (leitura !== "lendo") mostrarOsCartoes();
  }, [leitura]);
  const proprias = typeof leitura === "string" ? [] : leitura.taticas;
  return (
    <>
      <Head>
        <title>Táticas | Prancheta</title>
      </Head>
      <ComAbas aberta="taticas">
        <TelaDeTaticas
          taticas={[...proprias, ...TATICAS_DE_EXEMPLO]}
          marcas={marcas}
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
