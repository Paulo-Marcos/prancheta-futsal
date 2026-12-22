import { Redirect } from "expo-router";
import { useState, useSyncExternalStore } from "react";
import type { Tatica } from "@/dominio/tatica/tatica";
import { sortearId, taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";
import { comecarTatica, primeiro, type Pedido } from "./comeco";
import { TelaDoEditor } from "./TelaDoEditor";

type Props = {
  pedido: Pedido;
  prontas: readonly Tatica[];
  aoConcluir: (id: string) => void;
};

/** A página exportada não conhece o endereço: a tática só nasce no aparelho da pessoa. */
export function EditorDeNova(props: Props) {
  const noAparelho = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  return noAparelho ? <Rascunho {...props} /> : null;
}

function Rascunho({ pedido, prontas, aoConcluir }: Props) {
  const [rascunho] = useState(() => comecarTatica(sortearId(), pedido, prontas));
  if (!rascunho) return <Redirect href="/criar" />;
  return (
    <TelaDoEditor
      tatica={rascunho}
      nova
      varianteInicial={primeiro(pedido.variante)}
      aoSalvar={taticasNoAparelho.guardar}
      aoConcluir={() => aoConcluir(rascunho.id)}
    />
  );
}
