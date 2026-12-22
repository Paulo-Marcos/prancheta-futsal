import { useState } from "react";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Gaveta, ParDeBotoes } from "@/compartilhado/controles/Gaveta";
import { acharTipo, limparTipo, TAMANHO_DO_TIPO } from "@/dominio/tatica/tipos";

type Props = {
  existentes: readonly string[];
  /** Diz se guardou. */
  aoCriar: (tipo: string) => Promise<boolean>;
  aoFechar: () => void;
};

export function NovoTipo({ existentes, aoCriar, aoFechar }: Props) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  async function criar() {
    const tipo = limparTipo(nome);
    const repetido = acharTipo(existentes, tipo);
    if (!tipo) return setErro("Dê um nome ao tipo.");
    if (repetido) return setErro(`“${repetido}” já está na lista.`);
    if (!(await aoCriar(tipo))) setErro("O aparelho não guardou. Libere espaço e tente de novo.");
  }

  return (
    <Gaveta
      titulo="Novo tipo"
      apoio="Ele passa a aparecer aqui e no filtro das táticas."
      aoFechar={aoFechar}
    >
      <CampoDeTexto
        rotulo="Nome do tipo"
        value={nome}
        onChangeText={(novo) => {
          setNome(novo);
          setErro(null);
        }}
        maxLength={TAMANHO_DO_TIPO}
        erro={erro}
      />
      <ParDeBotoes
        cancelar={{ nome: "Cancelar", aoTocar: aoFechar }}
        confirmar={{ nome: "Criar tipo", aoTocar: () => void criar() }}
      />
    </Gaveta>
  );
}
