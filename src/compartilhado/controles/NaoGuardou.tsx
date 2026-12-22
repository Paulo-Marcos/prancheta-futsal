import { cores } from "../tema/tema";
import { Texto } from "./Texto";

/** Por que o aparelho não guardou, se não guardou. */
export function NaoGuardou({ falha }: { falha: string | null }) {
  if (falha === null) return null;
  return (
    <Texto role="alert" tamanho={14} peso={600} cor={cores.erro}>
      {falha}
    </Texto>
  );
}
