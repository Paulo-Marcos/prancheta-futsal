import type { Desenho } from "@/dominio/jogada/jogada";
import { Explicacao } from "./Explicacao";
import { QuemEstaEmQuadra } from "./QuemEstaEmQuadra";

type Props = {
  desenho: Desenho;
  aviso: string | null;
  aoMudar: (como: (desenho: Desenho) => Desenho) => void;
};

/** De onde todos saem, e quem está em quadra. */
export function PainelDoInicio({ desenho, aviso, aoMudar }: Props) {
  return (
    <>
      <Explicacao
        titulo="Monte a posição inicial"
        texto={aviso ?? "Arraste as peças. Toque em uma para dar a bola."}
      />
      <QuemEstaEmQuadra desenho={desenho} aoMudar={aoMudar} />
    </>
  );
}
