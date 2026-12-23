import { NovaVariante, OpcoesDoPasso, TextoNaFolha, TrocaDeVariante } from "./janelas";
import type { useEdicao } from "./useEdicao";
import type { useGestos } from "./useGestos";

export type Janela = "passo" | "texto" | "variante" | "variantes";

type Props = {
  aberta: Janela | null;
  aoAbrir: (janela: Janela | null) => void;
  edicao: ReturnType<typeof useEdicao>;
  gestos: ReturnType<typeof useGestos>;
  /** O que o painel não teve lugar para dizer. */
  ajuda?: string;
  aoSairDoTexto: () => void;
};

/** As folhas de passo e de variante. Quem escolhe algo fecha a folha e recomeça sem peça. */
export function JanelasDaEdicao({ aberta, aoAbrir, edicao, gestos, ajuda, aoSairDoTexto }: Props) {
  const fechar = () => aoAbrir(null);
  if (aberta === "passo") {
    return (
      <OpcoesDoPasso
        passo={edicao.passo}
        variantes={edicao.tatica.variantes.length}
        ajuda={ajuda}
        aoCriarVariante={() => aoAbrir("variante")}
        aoApagar={() => {
          fechar();
          gestos.recomecar();
          edicao.apagarPasso();
        }}
        aoFechar={fechar}
      />
    );
  }
  if (aberta === "texto") {
    return (
      <TextoNaFolha
        passo={edicao.passo}
        texto={edicao.desenho.passos[edicao.passo - 1]?.texto ?? ""}
        aoEscrever={gestos.escrever}
        aoFechar={fechar}
        aoSair={aoSairDoTexto}
      />
    );
  }
  if (aberta === "variante") {
    return (
      <NovaVariante
        ate={edicao.passosParaVariante}
        existentes={edicao.tatica.variantes}
        aoCriar={(pedido) => {
          fechar();
          gestos.recomecar();
          edicao.criarVariante(pedido);
        }}
        aoFechar={fechar}
      />
    );
  }
  if (aberta === "variantes") {
    return (
      <TrocaDeVariante
        variantes={edicao.tatica.variantes}
        aberta={edicao.variante.id}
        aoEscolher={(id) => {
          fechar();
          gestos.recomecar(edicao.trocarVariante(id));
        }}
        aoFechar={fechar}
      />
    );
  }
  return null;
}
