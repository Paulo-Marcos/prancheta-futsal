import { useRef, useState, type ReactNode } from "react";
import { Botao } from "@/compartilhado/controles/Botao";
import { NaoGuardou } from "@/compartilhado/controles/NaoGuardou";
import { esperarOEco, useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { usePeloTeclado } from "@/compartilhado/controles/usePeloTeclado";
import { tentarGuardar } from "@/compartilhado/tentarGuardar";
import type { Desenho, Posicao } from "@/dominio/jogada/jogada";
import { Assunto } from "./Assunto";
import { TelaComQuadra } from "./TelaComQuadra";

/** O que a pessoa montou vira uma tática dela, no lugar em que ela já cria as outras. */
export type Guardar = {
  naEquipe: boolean;
  /** Diz se guardou. */
  guardar: (desenho: Desenho) => Promise<boolean>;
  aoGuardar: () => void;
};

type Props = {
  topo: ReactNode;
  desenho: Desenho;
  voce: Posicao;
  /** Ausente para quem, na equipe, não cria táticas. */
  guardar?: Guardar;
  comFoco: boolean;
  aoSair: () => void;
};

export function PassoMontado({ topo, desenho, voce, guardar, comFoco, aoSair }: Props) {
  // Nasce onde estava "Pronto".
  const { ehEco } = useEcoDoToque(true);
  const { ouvir } = usePeloTeclado(comFoco);
  const [falha, setFalha] = useState<string | null>(null);
  const guardando = useRef(false);

  /** Uma vez só, e só sai depois que o segundo de um toque duplo já não cai no editor. */
  async function continuar({ guardar: gravar, aoGuardar }: Guardar) {
    if (ehEco() || guardando.current) return;
    guardando.current = true;
    const recusa = await tentarGuardar(() => gravar(desenho));
    setFalha(recusa);
    if (recusa !== null) return void (guardando.current = false);
    await esperarOEco();
    aoGuardar();
  }

  return (
    <TelaComQuadra
      topo={topo}
      desenho={desenho}
      voce={voce}
      rotulo="O passo que você criou, com a sua corrida e o passe."
      ouvir={ouvir}
    >
      <Assunto titulo="Você criou um passo" texto={perguntar(guardar)} />
      <NaoGuardou falha={falha} />
      {guardar && (
        <Botao comFoco={comFoco} aoTocar={() => void continuar(guardar)}>
          Guardar e continuar
        </Botao>
      )}
      <Botao
        tipo={guardar && "secundario"}
        comFoco={comFoco && !guardar}
        aoTocar={() => !ehEco() && !guardando.current && aoSair()}
      >
        Ver as táticas
      </Botao>
    </TelaComQuadra>
  );
}

function perguntar(guardar: Guardar | undefined): string {
  if (!guardar) return "É assim que se monta uma tática, um passo de cada vez.";
  return guardar.naEquipe
    ? "Quer guardar na sua equipe e continuar a tática daqui?"
    : "Quer guardar e continuar a sua tática daqui?";
}
