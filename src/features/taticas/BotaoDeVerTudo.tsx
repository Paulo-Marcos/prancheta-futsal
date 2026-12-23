import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";
import { A_MAIS_NO_INICIO } from "./BotaoDoInicio";

type Props = {
  tocando: boolean;
  /** Em tela muito estreita fica só o nome, e o botão encolhe. */
  comIcone: boolean;
  /** O vizinho da esquerda é o do início, mais largo: este cede a diferença, e o principal não se mexe. */
  estreito: boolean;
  aoVer: () => void;
  aoParar: () => void;
};

/** Um botão só: enquanto a jogada toca sozinha, ele a para. */
export function BotaoDeVerTudo({ tocando, comIcone, estreito, aoVer, aoParar }: Props) {
  const { marcarMudanca, ehEco } = useEcoDoToque();

  // O nome troca debaixo do dedo quando começa e quando acaba, mesmo que acabe sozinha: sem isto um
  // toque duplo começaria e pararia, e quem ia parar no fim a veria recomeçar.
  useEffect(() => {
    if (!tocando) return;
    marcarMudanca();
    return marcarMudanca;
  }, [tocando, marcarMudanca]);

  function tocar() {
    if (ehEco()) return;
    if (tocando) aoParar();
    else aoVer();
  }

  return (
    <Botao
      tipo="secundario"
      icone={comIcone ? (tocando ? "parar" : "reproduzir") : undefined}
      aoTocar={tocar}
      style={[
        estilos.botao,
        { width: (comIcone ? 102 : 78) - (estreito ? A_MAIS_NO_INICIO : 0) },
        estreito && estilos.apertado,
      ]}
    >
      {tocando ? "Parar" : "Ver tudo"}
    </Botao>
  );
}

const estilos = StyleSheet.create({
  // A largura é fixa: os vizinhos não se mexem quando o nome troca.
  botao: { paddingHorizontal: 0, gap: 5 },
  apertado: { gap: 3 },
});
