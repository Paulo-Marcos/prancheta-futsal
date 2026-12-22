import { router } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import type { TextInput } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { useFocoAoAbrir } from "@/compartilhado/controles/useFocoAoAbrir";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { escreverLink, lerMensagem } from "@/dominio/link/link";
import { EXPLICACAO } from "./problemas";

/**
 * Traz para este app a tática de uma mensagem. No iPhone é o único caminho: lá o link abre no Safari,
 * que não divide o que guarda com o app da tela inicial.
 */
export function AbrirLink({ aoFechar }: { aoFechar: () => void }) {
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const campo = useRef<ComponentRef<typeof TextInput>>(null);
  // Não basta `autoFocus`: a folha anterior, ao sair, devolve o foco a quem a abriu.
  useFocoAoAbrir(campo, true);
  // Esta folha nasce debaixo do dedo que a pediu, com o Abrir ali perto.
  const { ehEco } = useEcoDoToque(true);

  function abrir() {
    if (ehEco()) return;
    const lido = lerMensagem(mensagem);
    if (lido === null) {
      return setErro("Aqui não tem uma tática. Copie a mensagem inteira e cole de novo.");
    }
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
        ref={campo}
        autoCapitalize="none"
        autoCorrect={false}
        erro={erro}
      />
      <Botao aoTocar={abrir}>Abrir</Botao>
    </Gaveta>
  );
}
