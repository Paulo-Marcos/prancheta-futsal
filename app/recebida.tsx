import { Redirect, router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { useMemo, useState } from "react";
import { lerLink } from "@/dominio/link/link";
import { adotarRecebida, procurarRecebida } from "@/dominio/link/recebida";
import type { Tatica } from "@/dominio/tatica/tatica";
import { taticasDoLugar } from "@/compartilhado/lugar/abertura";
import { FaltouParteDoApp } from "@/compartilhado/lugar/FaltouParteDoApp";
import { acharOndeEdita } from "@/compartilhado/lugar/lugar";
import { pacote } from "@/compartilhado/lugar/pacote";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import {
  AbrindoRecebida,
  Casca,
  LinkQuebrado,
} from "@/features/taticas/compartilhar/CascaDaRecebida";
import { TelaRecebida } from "@/features/taticas/compartilhar/TelaRecebida";
import { sortearId } from "@/infraestrutura/aparelho/registros";
import { taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";

/** Abre a tática que veio inteira no endereço, depois de `#`. */
export default function RotaRecebida() {
  const { "#": codigo = "" } = useLocalSearchParams<{ "#"?: string }>();
  const { leitura, lugar, tentarDeNovo } = useTaticasGuardadas();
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
      ) : leitura === "faltou parte" ? (
        <Casca>
          <FaltouParteDoApp aoTentar={tentarDeNovo} />
        </Casca>
      ) : (
        <Recebida
          key={codigo}
          tatica={link.tatica}
          daPessoa={leitura === "falhou" ? [] : leitura.taticas}
          lugar={lugar}
        />
      )}
    </>
  );
}

type Props = { tatica: Tatica; daPessoa: readonly Tatica[]; lugar: Lugar | null };

function Recebida({ tatica, daPessoa, lugar }: Props) {
  // Um só por link aberto: tentar de novo não pode fazer duas.
  const [id] = useState(sortearId);
  const jaTenho = useMemo(
    () => procurarRecebida(tatica, [...daPessoa, ...TATICAS_DE_EXEMPLO]),
    [tatica, daPessoa],
  );
  if (jaTenho?.igual) return <Redirect href={`/tatica/${jaTenho.id}`} />;

  /** `equipeId` nulo é só neste celular. */
  async function guardar(equipeId: string | null): Promise<boolean> {
    const la = await procurarNoDestino(tatica, equipeId);
    if (!la?.igual) {
      const minha = adotarRecebida(tatica, id, la !== null);
      if (
        !(await taticasDoLugar(
          lugar && equipeId ? { equipeId, pessoaId: lugar.pessoaId } : null,
        ).criar(minha))
      )
        return false;
    }
    if (lugar) await pacote().mudarDeLugar(equipeId);
    router.replace(`/tatica/${la?.igual ? la.id : id}`);
    return true;
  }

  return (
    <TelaRecebida
      tatica={tatica}
      aoGuardar={guardar}
      ondeGuardar={acharOndeEdita(lugar)}
      aoAbrirAMinha={jaTenho ? () => router.replace(`/tatica/${jaTenho.id}`) : undefined}
    />
  );
}

/** Quem escolhe outro lugar pode já ter a tática lá: guardar de novo faria duas. */
async function procurarNoDestino(tatica: Tatica, equipeId: string | null) {
  if (equipeId) {
    const { taticas } = await pacote().lerTaticasDe(equipeId);
    // A equipe ainda não guarda vídeo: a de lá é a mesma sem eles.
    return procurarRecebida({ ...tatica, videos: undefined }, taticas);
  }
  const { taticas } = await taticasNoAparelho.ler();
  return procurarRecebida(tatica, [...taticas, ...TATICAS_DE_EXEMPLO]);
}
