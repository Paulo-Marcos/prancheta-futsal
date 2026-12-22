import { Alerta } from "@/compartilhado/controles/Alerta";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Carregando } from "@/compartilhado/controles/Carregando";
import type { Leitura } from "./useTaticasGuardadas";

type Props = { leitura: Leitura; aoTentar: () => void };

/** O que a pessoa precisa saber da leitura do aparelho, no alto da lista. Sem problema, nada. */
export function AvisoDeLeitura({ leitura, aoTentar }: Props) {
  if (leitura === "lendo") return <Carregando texto="Abrindo suas táticas…" />;
  if (leitura === "falhou") return <NadaAbriu aoTentar={aoTentar} />;
  const { danificadas, futuras } = leitura;
  return (
    <>
      {danificadas.length > 0 && (
        <Alerta
          titulo={contar(danificadas.length)}
          texto={
            danificadas.length === 1
              ? "Ela continua guardada no aparelho. As outras estão abaixo."
              : "Elas continuam guardadas no aparelho. As outras estão abaixo."
          }
        />
      )}
      {futuras.length > 0 && (
        <Alerta
          titulo={contar(futuras.length)}
          texto={`${futuras.length === 1 ? "Foi feita" : "Foram feitas"} ${VERSAO_NOVA}`}
        />
      )}
    </>
  );
}

const VERSAO_NOVA = "numa versão mais nova do app. Atualize o app para abrir.";

function contar(quantas: number): string {
  return quantas === 1 ? "1 tática não abriu" : `${quantas} táticas não abriram`;
}

/** O mesmo, para quem pediu uma tática só. */
export function EstaNaoAbriu({ futura }: { futura: boolean }) {
  return (
    <Alerta
      titulo="Esta tática não abriu"
      texto={futura ? `Foi feita ${VERSAO_NOVA}` : "Ela continua guardada no aparelho."}
    />
  );
}

export function NadaAbriu({ aoTentar }: { aoTentar: () => void }) {
  return (
    <Aviso
      icone="quadra"
      titulo="Suas táticas não abriram"
      texto="O aparelho não deixou o app ler o que está guardado. Se a janela for privada, use uma comum."
      acao={{ nome: "Tentar de novo", aoTocar: aoTentar, tipo: "secundario" }}
    />
  );
}
