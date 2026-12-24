import { Botao } from "@/compartilhado/controles/Botao";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { Assunto } from "./Assunto";

type Props = {
  comFoco: boolean;
  aoCriar: () => void;
  aoSair: () => void;
};

/** Quem só quer estudar já pode parar aqui. */
export function EstudoFeito({ comFoco, aoCriar, aoSair }: Props) {
  // Nasce onde estava "Continuar".
  const { ehEco } = useEcoDoToque(true);
  return (
    <>
      <Assunto
        titulo="Você já sabe estudar uma tática"
        texto="Em Opções, dentro de cada tática, você troca de posição e de variante."
      />
      <Botao comFoco={comFoco} aoTocar={() => !ehEco() && aoCriar()}>
        Aprender a criar
      </Botao>
      <Botao tipo="secundario" aoTocar={() => !ehEco() && aoSair()}>
        Ver as táticas
      </Botao>
    </>
  );
}
