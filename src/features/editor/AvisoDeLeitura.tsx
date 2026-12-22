import { Aviso } from "@/compartilhado/controles/Aviso";
import type { Leitura } from "./useTaticasGuardadas";

type Props = { leitura: Leitura; aoTentar: () => void };

/** Diz quando alguma tática da pessoa não pôde ser lida. Sem problema, não aparece. */
export function AvisoDeLeitura({ leitura, aoTentar }: Props) {
  if (leitura === "lendo") return null;
  if (leitura === "falhou") {
    return (
      <Aviso
        icone="quadra"
        titulo="Suas táticas não abriram"
        texto="O aparelho não deixou o app ler o que está guardado. Se a janela for privada, use uma comum."
        acao={{ nome: "Tentar de novo", aoTocar: aoTentar, tipo: "secundario" }}
      />
    );
  }
  const quantas = leitura.danificadas.length;
  if (quantas === 0) return null;
  return (
    <Aviso
      icone="quadra"
      titulo={quantas === 1 ? "Uma tática não abriu" : `${quantas} táticas não abriram`}
      texto="O que está guardado neste aparelho veio danificado e não foi apagado. As outras funcionam."
    />
  );
}
