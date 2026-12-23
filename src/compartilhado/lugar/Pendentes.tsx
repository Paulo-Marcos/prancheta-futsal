import { router } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import { enviarRascunho } from "@/infraestrutura/equipe/gravar";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import type { Rascunho } from "@/infraestrutura/equipe/rascunhos";
import { NaoSubiu } from "@/infraestrutura/equipe/recusa";
import { nomearRascunho } from "@/infraestrutura/equipe/resgate";
import { enderecarFim, JanelaDaRecusa, type Fim } from "./JanelaDaRecusa";
import { podeEditar } from "./lugar";

type Props = { lugar: Lugar; aoMudar: () => unknown };

/** O que a pessoa mudou e a equipe ainda não vê, no alto da lista. */
export function Pendentes({ lugar, aoMudar }: Props) {
  const [enviando, setEnviando] = useState<string | null>(null);
  const [falha, setFalha] = useState<NaoSubiu | null>(null);
  const ocupado = useRef(false);
  const { equipe } = lugar;
  if (!equipe) return null;
  const edita = podeEditar(lugar);

  async function abrir({ tipo, registro: { id }, pronto }: Rascunho) {
    // Quem não edita mais não volta ao editor: tentar enviar diz isso e deixa ficar com o que fez.
    if (!pronto && edita) return router.push(enderecarEdicao(tipo, id));
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(id);
    try {
      await enviarRascunho({ equipeId: equipe!.id, pessoaId: lugar.pessoaId, tipo, id });
    } catch (erro) {
      if (erro instanceof NaoSubiu) setFalha(erro);
    }
    ocupado.current = false;
    setEnviando(null);
    await aoMudar();
  }

  function terminar(fim: Fim) {
    setFalha(null);
    if (fim.como === "ver") router.push(enderecarFim(fim));
    else void aoMudar();
  }

  return (
    <>
      {lugar.rascunhos.map((rascunho) => {
        const { registro, pronto, revisao } = rascunho;
        const nome = nomearRascunho(rascunho);
        const feito = revisao === null ? "criou" : "mudou";
        const fazendo = revisao === null ? "criando" : "mudando";
        return (
          <Pressable
            key={registro.id}
            role="button"
            onPress={() => void abrir(rascunho)}
            style={({ pressed }) => [estilos.cartao, pressed && estilos.pressionado]}
          >
            <View style={estilos.textos}>
              <Texto tamanho={16} peso={700}>
                {pronto ? `Você ${feito} ${nome}` : `Você estava ${fazendo} ${nome}`}
              </Texto>
              <Texto tamanho={14} cor={cores.suave}>
                {enviando === registro.id
                  ? "Enviando…"
                  : pronto
                    ? "A equipe ainda não vê. Toque para enviar."
                    : "A equipe ainda não vê. Toque para continuar."}
              </Texto>
            </View>
            <Icone nome="avanca" cor={cores.azul} tamanho={20} />
          </Pressable>
        );
      })}
      {falha?.rascunho && (
        <JanelaDaRecusa
          key={falha.rascunho.id}
          falha={falha}
          aoContinuar={() => setFalha(null)}
          aoTerminar={terminar}
        />
      )}
    </>
  );
}

/** O editor pergunta se é para continuar, e ela acaba de dizer que sim. */
const enderecarEdicao = (tipo: Rascunho["tipo"], id: string) =>
  ({
    pathname: tipo === "tatica" ? "/tatica/[id]/editar" : "/treinos/[id]/editar",
    params: { id, continuar: "sim" },
  }) as const;

const estilos = StyleSheet.create({
  cartao: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: cores.azulClaro,
  },
  pressionado: { opacity: 0.6 },
  textos: { flex: 1 },
});
