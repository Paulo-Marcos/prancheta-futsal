import type { Guardadas } from "@/infraestrutura/aparelho/taticas";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { EquipeVazia } from "./EquipeVazia";
import { EscolhaDeLugar } from "./EscolhaDeLugar";
import { FaixaDoLugar, SemCopia } from "./FaixaDoLugar";
import { Pendentes } from "./Pendentes";

type Pedido = {
  lugar: Lugar;
  lista: "táticas" | "treinos";
  /** O que há nela. Só a de táticas diz que está vazia. */
  lida?: Guardadas | null;
  /** O lugar mudou, ou é hora de tentar de novo: a tela lê outra vez. */
  reler: () => void;
};

/** O que a lista de quem tem equipe tem a mais, em Táticas e em Treinos. */
export function montarLista({ lugar, lista, lida, reler }: Pedido) {
  const { equipe, falha, semCopia, rascunhos } = lugar;
  // A leitura de agora não deu certo, e o que se vê é a última.
  const deAntes = equipe !== null && falha !== null && !semCopia;
  const vazia =
    equipe !== null &&
    lida?.taticas.length === 0 &&
    lida.danificadas.length + lida.futuras.length === 0;
  const ocupada = rascunhos.length > 0 || semCopia || vazia;
  return {
    escolha: <EscolhaDeLugar lugar={lugar} lista={lista} aoMudar={reler} />,
    faixa: deAntes && <FaixaDoLugar lugar={lugar} />,
    pendentes: <Pendentes lugar={lugar} aoMudar={reler} />,
    /** O alto da lista já pede a atenção da pessoa. */
    avisa: deAntes || ocupada,
    /**
     * O mesmo, sem a faixa de cima: que a equipe não respondeu só se sabe depois de a lista aparecer, e o
     * que já está nela não pode sumir por isso.
     */
    ocupada,
    /** No lugar da lista. Nulo se há o que listar. */
    noLugarDela: semCopia ? (
      <SemCopia lugar={lugar} aoTentar={reler} />
    ) : vazia ? (
      <EquipeVazia lugar={lugar} />
    ) : null,
  };
}
