import { Redirect, router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { useMemo } from "react";
import { lerLink } from "@/dominio/link/link";
import { adotarRecebida, procurarRecebida } from "@/dominio/link/recebida";
import type { Tatica } from "@/dominio/tatica/tatica";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { AbrindoRecebida, LinkQuebrado } from "@/features/taticas/compartilhar/CascaDaRecebida";
import { TelaRecebida } from "@/features/taticas/compartilhar/TelaRecebida";
import { sortearId, taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";

/** Abre a tática que veio inteira no endereço, depois de `#`. */
export default function RotaRecebida() {
  const { "#": codigo = "" } = useLocalSearchParams<{ "#"?: string }>();
  const { leitura } = useTaticasGuardadas();
  const link = useMemo(() => lerLink(codigo), [codigo]);
  return (
    <>
      <Head>
        <title>
          {"tatica" in link ? `${link.tatica.nome} | Prancheta` : "Tática recebida | Prancheta"}
        </title>
      </Head>
      {/* A página exportada não conhece o link: até o aparelho responder, não há o que afirmar. */}
      {leitura === "lendo" ? (
        <AbrindoRecebida />
      ) : "problema" in link ? (
        <LinkQuebrado problema={link.problema} />
      ) : (
        <Recebida
          key={codigo}
          tatica={link.tatica}
          daPessoa={leitura === "falhou" ? [] : leitura.taticas}
        />
      )}
    </>
  );
}

function Recebida({ tatica, daPessoa }: { tatica: Tatica; daPessoa: readonly Tatica[] }) {
  const jaTenho = useMemo(
    () => procurarRecebida(tatica, [...daPessoa, ...TATICAS_DE_EXEMPLO]),
    [tatica, daPessoa],
  );
  if (jaTenho?.igual) return <Redirect href={`/tatica/${jaTenho.id}`} />;

  async function guardar(): Promise<boolean> {
    const minha = adotarRecebida(tatica, sortearId(), jaTenho !== null);
    const guardou = await taticasNoAparelho.guardar(minha);
    if (guardou) router.replace(`/tatica/${minha.id}`);
    return guardou;
  }

  return (
    <TelaRecebida
      tatica={tatica}
      aoGuardar={guardar}
      aoAbrirAMinha={jaTenho ? () => router.replace(`/tatica/${jaTenho.id}`) : undefined}
    />
  );
}
