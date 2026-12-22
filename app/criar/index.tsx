import { router } from "expo-router";
import Head from "expo-router/head";
import { TelaDeCriar } from "@/features/editor/TelaDeCriar";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";

export default function RotaDeCriar() {
  const { tipos, criarTipo } = useTaticasGuardadas();
  return (
    <>
      <Head>
        <title>Criar tática | Prancheta</title>
      </Head>
      <TelaDeCriar
        tipos={tipos}
        aoCriarTipo={criarTipo}
        aoAbrirQuadra={(params) => router.replace({ pathname: "/criar/quadra", params })}
        aoCopiar={(nome) => router.push({ pathname: "/criar/copiar", params: { nome } })}
      />
    </>
  );
}
