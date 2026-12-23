import { Alerta } from "@/compartilhado/controles/Alerta";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { FaltouParteDoApp } from "@/compartilhado/lugar/FaltouParteDoApp";
import type { TreinosGuardados } from "@/infraestrutura/aparelho/treinos";

const VERSAO_NOVA = "numa versão mais nova do app. Atualize o app para abrir.";

type Props = TreinosGuardados & {
  /** Os treinos são de uma equipe: é lá que eles continuam. */
  naEquipe?: boolean;
};

const ondeEsta = (naEquipe: boolean) => (naEquipe ? "na equipe" : "guardado no aparelho");

/** Os treinos que estão no aparelho e não abriram. Sem nenhum, nada. */
export function AvisoDeLeitura({ danificados, futuros, naEquipe = false }: Props) {
  return (
    <>
      {danificados.length > 0 && (
        <Alerta
          titulo={contar(danificados.length)}
          texto={
            danificados.length === 1
              ? `Ele continua ${ondeEsta(naEquipe)}.`
              : `Eles continuam ${naEquipe ? "na equipe" : "guardados no aparelho"}.`
          }
        />
      )}
      {futuros.length > 0 && (
        <Alerta
          titulo={contar(futuros.length)}
          texto={`${futuros.length === 1 ? "Foi feito" : "Foram feitos"} ${VERSAO_NOVA}`}
        />
      )}
    </>
  );
}

function contar(quantos: number): string {
  return quantos === 1 ? "1 treino não abriu" : `${quantos} treinos não abriram`;
}

/** O mesmo, para quem pediu um treino só. */
export function EsteNaoAbriu({ futuro, naEquipe }: { futuro: boolean; naEquipe: boolean }) {
  return (
    <Alerta
      titulo="Este treino não abriu"
      texto={futuro ? `Foi feito ${VERSAO_NOVA}` : `Ele continua ${ondeEsta(naEquipe)}.`}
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
      icone="calendario"
      titulo="Seus treinos não abriram"
      texto="O aparelho não deixou o app ler o que está guardado. Se a janela for privada, use uma comum."
      acao={{ nome: "Tentar de novo", aoTocar: aoTentar, tipo: "secundario" }}
    />
  );
}
