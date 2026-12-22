import { Aviso } from "@/compartilhado/controles/Aviso";
import { Botao } from "@/compartilhado/controles/Botao";
import type { Falha } from "@/dominio/equipe/falhas";
import { FRASES } from "./frases";

type Props = {
  falha: Falha;
  /** O que dizer, quando a tela sabe dizer melhor. */
  frase?: { titulo: string; texto: string };
  aoTentar: () => void;
};

/** A tela toda depende do que não chegou: diz por quê e deixa tentar de novo. */
export function NaoAbriu({ falha, frase = FRASES[falha], aoTentar }: Props) {
  return (
    <Aviso icone={falha === "sem_internet" ? "semSinal" : "alerta"} {...frase}>
      <Botao aoTocar={aoTentar}>Tentar de novo</Botao>
    </Aviso>
  );
}
