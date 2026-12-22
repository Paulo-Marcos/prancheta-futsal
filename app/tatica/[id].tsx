import { useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import type { Tatica } from "@/dominio/tatica/tatica";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { TelaDaTatica } from "@/features/taticas/TelaDaTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";

export function generateStaticParams() {
  return TATICAS_DE_EXEMPLO.map(({ id }) => ({ id }));
}

/** Vindo do roteiro de um treino, diz a variante a abrir e para onde voltar. */
type Endereco = { id: string; variante?: string; treino?: string };

export default function RotaDaTatica() {
  const { id, variante, treino } = useLocalSearchParams<Endereco>();
  const daquele = { varianteInicial: variante, treino };
  const exemplo = TATICAS_DE_EXEMPLO.find((este) => este.id === id);
  if (exemplo) return <Pagina {...daquele} tatica={exemplo} editavel={false} />;
  return (
    <TaticaPropria id={id} senao={<TelaNaoEncontrada />}>
      {(tatica) => <Pagina {...daquele} tatica={tatica} editavel />}
    </TaticaPropria>
  );
}

type PaginaProps = {
  tatica: Tatica;
  editavel: boolean;
  varianteInicial?: string;
  treino?: string;
};

function Pagina({ tatica, editavel, varianteInicial, treino }: PaginaProps) {
  return (
    <>
      <Head>
        <title>{`${tatica.nome} | Prancheta`}</title>
      </Head>
      {/* Tática editada recomeça: o passo e a variante de antes podem não existir mais. */}
      <TelaDaTatica
        key={JSON.stringify(tatica)}
        tatica={tatica}
        editavel={editavel}
        varianteInicial={varianteInicial}
        volta={treino ? { para: `/treinos/${treino}`, nome: "Voltar para o treino" } : undefined}
      />
    </>
  );
}
