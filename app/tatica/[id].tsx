import { useSyncExternalStore } from "react";
import { router, useLocalSearchParams, type Href } from "expo-router";
import Head from "expo-router/head";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import type { Origem } from "@/features/taticas/enderecarTatica";
import { TelaDaTatica } from "@/features/taticas/TelaDaTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { conferirUso } from "@/infraestrutura/aparelho/treinos";

export function generateStaticParams() {
  return TATICAS_DE_EXEMPLO.map(({ id }) => ({ id }));
}

/** Vindo do roteiro de um treino, diz a variante a abrir e para onde voltar. */
type Endereco = { id: string } & Origem;

export default function RotaDaTatica() {
  const { id, variante, treino } = useLocalSearchParams<Endereco>();
  const origem = useNoAparelho() ? { variante, treino } : {};
  const exemplo = TATICAS_DE_EXEMPLO.find((este) => este.id === id);
  if (exemplo) return <DeExemplo origem={origem} tatica={exemplo} />;
  return (
    <TaticaPropria id={id} senao={<TelaNaoEncontrada />}>
      {(tatica, guardadas) => (
        <Pagina origem={origem} tatica={tatica} editavel guardadas={guardadas} />
      )}
    </TaticaPropria>
  );
}

/** Não espera o aparelho para aparecer: dele só vem o que a pessoa marcou nela. */
function DeExemplo(props: Pick<PaginaProps, "tatica" | "origem">) {
  return <Pagina {...props} editavel={false} guardadas={useTaticasGuardadas()} />;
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
  guardadas: Pick<ReturnType<typeof useTaticasGuardadas>, "marcas" | "marcar" | "apagar">;
};

function Pagina({ tatica, editavel, origem, guardadas }: PaginaProps) {
  const { marcas, marcar, apagar } = guardadas;
  const { variante, treino } = origem;
  const deTreino: Href | undefined = treino ? `/treinos/${treino}` : undefined;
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
        estudo={{
          marcado: marcas.estudadas.has(tatica.id),
          aoMarcar: (marcado) => marcar("estudo", tatica.id, marcado),
        }}
        arquivo={{
          arquivada: marcas.arquivadas.has(tatica.id),
          aoArquivar: (arquivada) => marcar("arquivo", tatica.id, arquivada),
          aoConferirUso: () => conferirUso(tatica.id),
          aoApagar: () => apagar(tatica.id),
          aoConcluir: () => router.dismissTo(deTreino ?? "/"),
        }}
        volta={deTreino ? { para: deTreino, nome: "Voltar para o treino" } : undefined}
      />
    </>
  );
}
