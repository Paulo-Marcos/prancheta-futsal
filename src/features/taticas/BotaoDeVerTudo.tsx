import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { useEcoDoToque } from "@/compartilhado/controles/useEcoDoToque";

type Props = {
  tocando: boolean;
  aoVer: () => void;
  aoParar: () => void;
};

/** Um botão só: enquanto a jogada toca sozinha, ele a para. */
export function BotaoDeVerTudo({ tocando, aoVer, aoParar }: Props) {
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
      icone={tocando ? "parar" : "reproduzir"}
      aoTocar={tocar}
      style={estilos.botao}
    >
      {tocando ? "Parar" : "Ver tudo"}
    </Botao>
  );
}

const estilos = StyleSheet.create({
  // Largura fixa: os vizinhos não se mexem quando o nome troca.
  botao: { width: 102, paddingHorizontal: 0, gap: 5 },
});
