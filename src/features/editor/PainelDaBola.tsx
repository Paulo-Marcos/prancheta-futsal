import { Botao } from "@/compartilhado/controles/Botao";
import { Explicacao } from "./Explicacao";

type Props = { peloTeclado: boolean; aoCancelar: () => void };

/** Pergunta quem recebe. A resposta é dada na quadra. */
export function PainelDaBola({ peloTeclado, aoCancelar }: Props) {
  return (
    <>
      <Explicacao
        titulo="Quem recebe?"
        texto={
          peloTeclado
            ? "Mova a mira com as setas e confirme com Enter."
            : "Toque em um atleta, ou em um ponto da quadra para lançar no espaço."
        }
      />
      <Botao tipo="secundario" aoTocar={aoCancelar} style={{ marginTop: "auto" }}>
        Cancelar
      </Botao>
    </>
  );
}
