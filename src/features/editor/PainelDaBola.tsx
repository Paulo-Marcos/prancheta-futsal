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
            ? "Tab escolhe um atleta. As setas movem a mira para lançar no espaço. Enter confirma."
            : "Toque em um atleta, ou em um ponto da quadra para lançar no espaço."
        }
      />
      <Botao tipo="secundario" aoTocar={aoCancelar} style={{ marginTop: "auto" }}>
        Cancelar
      </Botao>
    </>
  );
}
