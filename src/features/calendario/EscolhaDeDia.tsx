import { useRef, useState } from "react";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { cores } from "@/compartilhado/tema/tema";
import { tentarGuardar } from "@/compartilhado/tentarGuardar";
import { mesDe, nomearData, type Dia } from "@/dominio/treino/dia";
import type { Treino } from "@/dominio/treino/treino";
import { CalendarioDoMes } from "./CalendarioDoMes";

type Props = {
  dia: Dia;
  hoje: Dia;
  /** Os já marcados aparecem no calendário, para ninguém marcar dois no mesmo dia sem ver. */
  treinos: readonly Treino[];
  aoEscolher: (dia: Dia) => void;
  aoFechar: () => void;
};

export function EscolhaDeDia({ dia, hoje, treinos, aoEscolher, aoFechar }: Props) {
  const [mes, setMes] = useState(mesDe(dia));
  return (
    <Gaveta titulo="Dia do treino" comFechar aoFechar={aoFechar}>
      <CalendarioDoMes
        mes={mes}
        aoTrocarMes={setMes}
        hoje={hoje}
        marcado={dia}
        dizerMarcado="escolhido"
        alturaFixa
        treinos={treinos}
        aoTocar={aoEscolher}
      />
    </Gaveta>
  );
}

type CopiaProps = Omit<Props, "aoEscolher"> & {
  /** Diz se guardou. */
  aoCopiar: (dia: Dia) => Promise<boolean>;
};

/** Copiar cria um treino: por isso o dia se escolhe e só depois se confirma. */
export function CopiaParaOutroDia({ dia, hoje, treinos, aoCopiar, aoFechar }: CopiaProps) {
  const [mes, setMes] = useState(mesDe(dia));
  const [escolhido, setEscolhido] = useState<Dia | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const copiando = useRef(false);
  // "Cancelar" nasce onde estava o "Copiar para outro dia" do treino cancelado.
  const { ehEco } = useEcoDoToque(true);

  async function copiar(para: Dia) {
    // Num toque duplo, o segundo chega antes de a tela se redesenhar.
    if (copiando.current) return;
    copiando.current = true;
    setFalha(await tentarGuardar(() => aoCopiar(para)));
    copiando.current = false;
  }

  return (
    <Gaveta titulo="Copiar para outro dia" comFechar aoFechar={aoFechar}>
      <CalendarioDoMes
        mes={mes}
        aoTrocarMes={setMes}
        hoje={hoje}
        marcado={escolhido}
        dizerMarcado="escolhido"
        alturaFixa
        treinos={treinos}
        aoTocar={setEscolhido}
      />
      {/* Um no lugar do outro: em tela baixa, com os dois a folha rolaria. */}
      {falha === null ? (
        <Texto cor={cores.suave}>O roteiro, a hora e o local vão junto.</Texto>
      ) : (
        <NaoGuardou falha={falha} />
      )}
      {escolhido ? (
        <Botao
          aoTocar={() => void copiar(escolhido)}
        >{`Copiar para ${nomearData(escolhido, hoje)}`}</Botao>
      ) : (
        <Botao tipo="secundario" aoTocar={() => !ehEco() && aoFechar()}>
          Cancelar
        </Botao>
      )}
    </Gaveta>
  );
}

/** Por que o aparelho não guardou, se não guardou. */
export function NaoGuardou({ falha }: { falha: string | null }) {
  if (falha === null) return null;
  return (
    <Texto role="alert" tamanho={14} peso={600} cor={cores.erro}>
      {falha}
    </Texto>
  );
}
