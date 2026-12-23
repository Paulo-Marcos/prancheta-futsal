import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { EquipeVazia } from "./EquipeVazia";
import { EscolhaDeLugar } from "./EscolhaDeLugar";
import { FaixaDoLugar, SemCopia } from "./FaixaDoLugar";
import { Pendentes } from "./Pendentes";

type Pedido = {
  lugar: Lugar;
  lista: "táticas" | "treinos";
  /** Não há nenhuma, nem uma que não abriu. */
  vazia: boolean;
  /** O lugar mudou, ou é hora de tentar de novo: a tela lê outra vez. */
  reler: () => void;
};

/** O que a lista de quem tem equipe tem a mais, em Táticas e em Treinos. */
export function montarLista({ lugar, lista, vazia, reler }: Pedido) {
  const { equipe, falha, semCopia, rascunhos } = lugar;
  // A leitura de agora não deu certo, e o que se vê é a última.
  const deAntes = equipe !== null && falha !== null && !semCopia;
  return {
    escolha: <EscolhaDeLugar lugar={lugar} lista={lista} aoMudar={reler} />,
    faixa: deAntes && <FaixaDoLugar lugar={lugar} />,
    pendentes: <Pendentes lugar={lugar} aoMudar={reler} />,
    /** O alto da lista já pede a atenção da pessoa. */
    avisa: deAntes || rascunhos.length > 0,
    /** No lugar da lista. Nulo se há o que listar. */
    noLugarDela: semCopia ? (
      <SemCopia lugar={lugar} aoTentar={reler} />
    ) : equipe && vazia ? (
      <EquipeVazia lugar={lugar} />
    ) : null,
  };
}
