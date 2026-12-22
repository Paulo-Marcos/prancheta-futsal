import { useState } from "react";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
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
  const [falhou, setFalhou] = useState(false);
  const [copiando, setCopiando] = useState(false);

  async function copiar(para: Dia) {
    if (copiando) return;
    setCopiando(true);
    setFalhou(!(await aoCopiar(para)));
    setCopiando(false);
  }

  return (
    <Gaveta titulo="Copiar para outro dia" comFechar aoFechar={aoFechar}>
      <CalendarioDoMes
        mes={mes}
        aoTrocarMes={setMes}
        hoje={hoje}
        marcado={escolhido}
        treinos={treinos}
        aoTocar={setEscolhido}
      />
      <Texto cor={cores.suave}>O roteiro, a hora e o local vão junto.</Texto>
      {falhou && <NaoGuardou />}
      {escolhido ? (
        <Botao
          aoTocar={() => void copiar(escolhido)}
        >{`Copiar para ${nomearData(escolhido)}`}</Botao>
      ) : (
        <Botao tipo="secundario" aoTocar={aoFechar}>
          Cancelar
        </Botao>
      )}
    </Gaveta>
  );
}

export function NaoGuardou() {
  return (
    <Texto role="alert" tamanho={14} peso={600} cor={cores.erro}>
      O aparelho não guardou. Libere espaço e tente de novo.
    </Texto>
  );
}
