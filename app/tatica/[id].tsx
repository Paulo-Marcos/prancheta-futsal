import { useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { TelaDaTatica } from "@/features/taticas/TelaDaTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";

export function generateStaticParams() {
  return TATICAS_DE_EXEMPLO.map(({ id }) => ({ id }));
}

export default function RotaDaTatica() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tatica = TATICAS_DE_EXEMPLO.find((exemplo) => exemplo.id === id);
  if (!tatica) return <TelaNaoEncontrada />;
  return (
    <>
      <Head>
        <title>{`${tatica.nome} | Prancheta`}</title>
      </Head>
      <TelaDaTatica key={tatica.id} tatica={tatica} />
    </>
  );
}
