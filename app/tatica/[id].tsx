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

export default function RotaDaTatica() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const exemplo = TATICAS_DE_EXEMPLO.find((este) => este.id === id);
  if (exemplo) return <Pagina tatica={exemplo} editavel={false} />;
  return (
    <TaticaPropria id={id} senao={<TelaNaoEncontrada />}>
      {(tatica) => <Pagina tatica={tatica} editavel />}
    </TaticaPropria>
  );
}

function Pagina({ tatica, editavel }: { tatica: Tatica; editavel: boolean }) {
  return (
    <>
      <Head>
        <title>{`${tatica.nome} | Prancheta`}</title>
      </Head>
      {/* Tática editada recomeça: o passo e a variante de antes podem não existir mais. */}
      <TelaDaTatica key={JSON.stringify(tatica)} tatica={tatica} editavel={editavel} />
    </>
  );
}
