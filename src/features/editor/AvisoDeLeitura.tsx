import { Alerta } from "@/compartilhado/controles/Alerta";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { FaltouParteDoApp } from "@/compartilhado/lugar/FaltouParteDoApp";
import { Carregando } from "@/compartilhado/controles/Carregando";
import type { Leitura } from "./useTaticasGuardadas";

type Props = {
  leitura: Leitura;
  aoTentar: () => void;
  /** As táticas são de uma equipe: é lá que elas continuam. */
  naEquipe?: boolean;
};

/** O que a pessoa precisa saber da leitura do aparelho, no alto da lista. Sem problema, nada. */
export function AvisoDeLeitura({ leitura, aoTentar, naEquipe = false }: Props) {
  if (leitura === "lendo") return <Carregando texto="Abrindo suas táticas…" />;
  if (typeof leitura === "string") return <NadaAbriu motivo={leitura} aoTentar={aoTentar} />;
  const { danificadas, futuras } = leitura;
  const onde = naEquipe ? "na equipe" : "guardadas no aparelho";
  return (
    <>
      {danificadas.length > 0 && (
        <Alerta
          titulo={contar(danificadas.length)}
          texto={
            danificadas.length === 1
              ? `Ela continua ${ondeEsta(naEquipe)}. As outras estão abaixo.`
              : `Elas continuam ${onde}. As outras estão abaixo.`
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

const ondeEsta = (naEquipe: boolean) => (naEquipe ? "na equipe" : "guardada no aparelho");

const VERSAO_NOVA = "numa versão mais nova do app. Atualize o app para abrir.";

function contar(quantas: number): string {
  return quantas === 1 ? "1 tática não abriu" : `${quantas} táticas não abriram`;
}

/** O mesmo, para quem pediu uma tática só. */
export function EstaNaoAbriu({ futura, naEquipe }: { futura: boolean; naEquipe: boolean }) {
  return (
    <Alerta
      titulo="Esta tática não abriu"
      texto={futura ? `Foi feita ${VERSAO_NOVA}` : `Ela continua ${ondeEsta(naEquipe)}.`}
    />
  );
}

type NadaProps = {
  /** O aparelho não deixou ler, ou o código da equipe não chegou. */
  motivo: "falhou" | "faltou parte";
  aoTentar: () => void;
};

export function NadaAbriu({ motivo, aoTentar }: NadaProps) {
  if (motivo === "faltou parte") return <FaltouParteDoApp aoTentar={aoTentar} />;
  return (
    <Aviso
      icone="quadra"
      titulo="Suas táticas não abriram"
      texto="O aparelho não deixou o app ler o que está guardado. Se a janela for privada, use uma comum."
      acao={{ nome: "Tentar de novo", aoTocar: aoTentar, tipo: "secundario" }}
    />
  );
}
