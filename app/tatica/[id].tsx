import { useSyncExternalStore } from "react";
import { useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import type { Origem } from "@/features/taticas/enderecarTatica";
import { TelaDaTatica } from "@/features/taticas/TelaDaTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";

export function generateStaticParams() {
  return TATICAS_DE_EXEMPLO.map(({ id }) => ({ id }));
}

/** Vindo do roteiro de um treino, diz a variante a abrir e para onde voltar. */
type Endereco = { id: string } & Origem;

export default function RotaDaTatica() {
  const { id, variante, treino } = useLocalSearchParams<Endereco>();
  const origem = useNoAparelho() ? { variante, treino } : {};
  const exemplo = TATICAS_DE_EXEMPLO.find((este) => este.id === id);
  if (exemplo) return <Pagina origem={origem} tatica={exemplo} editavel={false} />;
  return (
    <TaticaPropria id={id} senao={<TelaNaoEncontrada />}>
      {(tatica) => <Pagina origem={origem} tatica={tatica} editavel />}
    </TaticaPropria>
  );
}

/**
 * A página exportada não conhece o que vem depois do `?`. O primeiro desenho no navegador precisa ser
 * igual a ela, e só o seguinte usa o endereço.
 */
function useNoAparelho(): boolean {
  return useSyncExternalStore(
    SEM_AVISO,
    () => true,
    () => false,
  );
}

const SEM_AVISO = () => () => undefined;

type PaginaProps = {
  tatica: Tatica;
  editavel: boolean;
  origem: Origem;
};

function Pagina({ tatica, editavel, origem }: PaginaProps) {
  const { variante, treino } = origem;
  return (
    <>
      <Head>
        <title>{`${tatica.nome} | Prancheta`}</title>
      </Head>
      {/* Tática editada recomeça: o passo e a variante de antes podem não existir mais. Outra variante
          no endereço também. */}
      <TelaDaTatica
        key={JSON.stringify([tatica, variante])}
        tatica={tatica}
        editavel={editavel}
        varianteInicial={variante}
        origem={origem}
        volta={treino ? { para: `/treinos/${treino}`, nome: "Voltar para o treino" } : undefined}
      />
    </>
  );
}
