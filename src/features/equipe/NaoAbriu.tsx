import { Aviso } from "@/compartilhado/controles/Aviso";
import type { Falha } from "@/dominio/equipe/falhas";
import { FRASES } from "./frases";

type Props = { falha: Falha; aoTentar: () => void };

/** A tela toda depende do que não chegou: diz por quê e deixa tentar de novo. */
export function NaoAbriu({ falha, aoTentar }: Props) {
  return (
    <Aviso
      icone={falha === "sem_internet" ? "semSinal" : "alerta"}
      {...FRASES[falha]}
      acao={{ nome: "Tentar de novo", aoTocar: aoTentar, tipo: "secundario" }}
    />
  );
}
