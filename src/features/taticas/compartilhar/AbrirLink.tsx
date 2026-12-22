import { router } from "expo-router";
import { useState } from "react";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { acharLink, escreverLink, lerLink } from "@/dominio/link/link";
import { EXPLICACAO } from "./problemas";

/**
 * Traz para este app a tática de uma mensagem. No iPhone é o único caminho: lá o link abre no Safari,
 * que não divide o que guarda com o app da tela inicial.
 */
export function AbrirLink({ aoFechar }: { aoFechar: () => void }) {
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  function abrir() {
    const codigo = acharLink(mensagem);
    if (codigo === null) {
      return setErro("Aqui não tem uma tática. Copie a mensagem inteira e cole de novo.");
    }
    const lido = lerLink(codigo);
    if ("problema" in lido) {
      const { titulo, texto } = EXPLICACAO[lido.problema];
      return setErro(`${titulo}. ${texto}`);
    }
    aoFechar();
    // Escrito de novo, o link perde o que a mensagem tinha em volta.
    router.push(escreverLink(lido.tatica) as `/recebida#${string}`);
  }

  return (
    <Gaveta titulo="Abrir link recebido" comFechar aoFechar={aoFechar}>
      <CampoDeTexto
        rotulo="Link da tática"
        value={mensagem}
        onChangeText={(nova) => {
          setMensagem(nova);
          setErro(null);
        }}
        onSubmitEditing={abrir}
        autoCapitalize="none"
        autoCorrect={false}
        erro={erro}
      />
      <Botao aoTocar={abrir}>Abrir</Botao>
    </Gaveta>
  );
}
