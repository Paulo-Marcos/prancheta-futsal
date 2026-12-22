import type { Href } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { NaoGuardou } from "@/compartilhado/controles/NaoGuardou";
import { Texto } from "@/compartilhado/controles/Texto";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import {
  enviarRascunho,
  passarParaOCelular,
  trocarPelaMinha,
  virarCopia,
} from "@/infraestrutura/equipe/gravar";
import { mudarDeLugar } from "@/infraestrutura/equipe/lugar";
import type { Alvo } from "@/infraestrutura/equipe/rascunhos";
import { NaoSubiu } from "@/infraestrutura/equipe/recusa";
import { explicarRecusa } from "./frases";

/** Como a pessoa resolveu, e em que tática ou treino isso ficou. */
export type Fim = {
  /** "enviou": a equipe já vê. "ver": quer a versão da equipe. Nos outros, a lista. */
  como: "enviou" | "ver" | "depois" | "no celular";
  alvo: Alvo;
};

type Props = {
  falha: NaoSubiu;
  /** Presente no editor, que grava de novo o que está na tela. Sem ele, vai o que está guardado. */
  aoTentar?: () => void;
  aoContinuar: () => void;
  aoTerminar: (fim: Fim) => void;
};

/**
 * O servidor não confirmou o que a pessoa salvou, e o rascunho está no aparelho. Nenhuma saída daqui o
 * apaga sem que ele esteja antes em outro lugar.
 */
export function JanelaDaRecusa({ falha: primeira, aoTentar, aoContinuar, aoTerminar }: Props) {
  const [falha, setFalha] = useState(primeira);
  const [fazendo, setFazendo] = useState(false);
  const [semLugar, setSemLugar] = useState(false);
  const ocupado = useRef(false);
  // Os botões nascem onde estava o de salvar, e os de uma recusa no lugar dos da outra.
  const { marcarMudanca, ehEco } = useEcoDoToque(true);
  const { nome: _, ...alvo } = falha.rascunho!;
  const { titulo, texto, saidas } = explicarRecusa(falha, alvo.tipo);

  /** Um pedido por vez. `fazer` devolve onde a tática ficou. */
  async function resolver(como: Fim["como"], fazer: () => Promise<Alvo | null>) {
    if (ocupado.current || ehEco()) return;
    ocupado.current = true;
    setFazendo(true);
    setSemLugar(false);
    try {
      const onde = await fazer();
      if (onde) return aoTerminar({ como, alvo: onde });
      setSemLugar(true);
    } catch (erro) {
      if (erro instanceof NaoSubiu && erro.rascunho) setFalha(erro);
      else setSemLugar(true);
    }
    marcarMudanca();
    ocupado.current = false;
    setFazendo(false);
  }

  const enviar = async (este: Alvo) => {
    await enviarRascunho(este);
    return este;
  };
  const tentar = () => {
    if (aoTentar && falha === primeira) {
      if (!ehEco()) aoTentar();
    } else void resolver("enviou", () => enviar(alvo));
  };
  const terminar = (como: Fim["como"]) => () => {
    if (!ehEco() && !ocupado.current) aoTerminar({ como, alvo });
  };
  const continuar = () => {
    if (!ehEco() && !ocupado.current) aoContinuar();
  };
  const trocar = () =>
    void resolver("enviou", async () => {
      await trocarPelaMinha(alvo);
      return alvo;
    });
  const ficarComEla = () =>
    void resolver("no celular", async () => {
      if (!(await passarParaOCelular(alvo))) return null;
      await mudarDeLugar(null);
      return alvo;
    });

  return (
    <Gaveta titulo={titulo} comFechar aoFechar={continuar}>
      <Texto role="status" tamanho={16} style={estilos.texto}>
        {texto}
      </Texto>
      <NaoGuardou
        falha={semLugar ? "O aparelho não guardou. Libere espaço e tente de novo." : null}
      />
      <View style={estilos.botoes}>
        {saidas === "tentar" && (
          <>
            <Botao aoTocar={tentar}>{fazendo ? "Enviando…" : "Tentar de novo"}</Botao>
            <Botao tipo="secundario" aoTocar={terminar("depois")}>
              Deixar para depois
            </Botao>
          </>
        )}
        {saidas === "escolher" && alvo.tipo === "tatica" && (
          <>
            {falha.foiEla && (
              <Botao aoTocar={trocar}>{fazendo ? "Trocando…" : "Ficar com a de agora"}</Botao>
            )}
            <Botao
              tipo={falha.foiEla ? "secundario" : "principal"}
              aoTocar={() => void resolver("enviou", async () => enviar(await virarCopia(alvo)))}
            >
              {fazendo ? "Guardando…" : "Guardar a minha como cópia"}
            </Botao>
            <Botao tipo="secundario" aoTocar={terminar("ver")}>
              Ver a versão salva
            </Botao>
          </>
        )}
        {saidas === "escolher" && alvo.tipo === "treino" && (
          <>
            <Botao aoTocar={terminar("ver")}>Ver a versão salva</Botao>
            <Botao tipo="secundario" aoTocar={trocar}>
              {fazendo ? "Trocando…" : "Trocar pela minha"}
            </Botao>
          </>
        )}
        {saidas === "ficar com ela" && (
          <Botao aoTocar={ficarComEla}>{fazendo ? "Guardando…" : "Guardar só neste celular"}</Botao>
        )}
        {saidas !== "tentar" && (
          <Botao tipo="texto" aoTocar={continuar}>
            {aoTentar ? "Continuar editando" : "Decidir depois"}
          </Botao>
        )}
      </View>
    </Gaveta>
  );
}

/** Para onde vai quem estava no editor. */
export function enderecarFim({ como, alvo: { tipo, id } }: Fim): Href {
  const abre = como === "enviou" || como === "ver";
  if (tipo === "tatica") return abre ? `/tatica/${id}` : "/";
  return abre ? `/treinos/${id}` : "/treinos";
}

const estilos = StyleSheet.create({
  texto: { lineHeight: 23.2 },
  botoes: { gap: 10 },
});
