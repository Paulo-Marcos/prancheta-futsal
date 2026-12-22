import { router, useLocalSearchParams, type Href } from "expo-router";
import Head from "expo-router/head";
import { useRef } from "react";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import type { Achada } from "@/dominio/treino/roteiro";
import { copiarTreino, type Treino } from "@/dominio/treino/treino";
import { TelaDoTreino } from "@/features/calendario/TelaDoTreino";
import { TreinoGuardado } from "@/features/calendario/TreinoGuardado";
import { useRelogio } from "@/features/calendario/useRelogio";
import { useTreinosGuardados } from "@/features/calendario/useTreinosGuardados";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { juntarTaticas } from "@/features/exemplo/juntarTaticas";
import { sortearId } from "@/infraestrutura/aparelho/registros";

/** A cópia que o último "Copiar" abriu. Fica fora da tela porque quem a lê é a tela seguinte. */
let ultimaCopia: string | null = null;

export default function RotaDoTreino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { leitura, lugar, criar, mudar, tentarDeNovo } = useTreinosGuardados({ id });
  const taticas = juntarTaticas(useTaticasGuardadas({ procurado: { tipo: "treino", id } }).leitura);
  /** A cópia que se tentou mandar: tentar de novo não pode fazer duas. */
  const tentada = useRef<Treino | null>(null);
  const agora = useRelogio();
  const enderecar = ({ tatica, variante }: Achada): Href => ({
    pathname: "/tatica/[id]",
    params: { id: tatica.id, variante: variante.id, treino: id },
  });

  return (
    <TreinoGuardado
      id={id}
      leitura={taticas === null || agora === null ? "lendo" : leitura}
      lugar={lugar}
      aoTentar={tentarDeNovo}
    >
      {(treino, { todos }) => (
        <>
          <Head>
            <title>{`${treino.foco} | Prancheta`}</title>
          </Head>
          <TelaDoTreino
            treino={treino}
            hoje={agora!.dia}
            treinos={todos}
            taticas={taticas!}
            podeMudar={podeEditar(lugar)}
            recemCopiado={id === ultimaCopia}
            enderecar={enderecar}
            aoAbrirTatica={(achada) => router.push(enderecar(achada))}
            aoEditar={(etapa) =>
              router.push({ pathname: "/treinos/[id]/editar", params: { id, etapa } })
            }
            aoMudar={(mudanca) => mudar(treino, mudanca)}
            aoCopiar={async (dia) => {
              if (tentada.current?.dia !== dia) {
                tentada.current = copiarTreino(treino, { id: sortearId(), dia });
              }
              const copia = tentada.current;
              const guardou = await criar(copia);
              if (guardou) {
                ultimaCopia = copia.id;
                tentada.current = null;
                router.push(`/treinos/${copia.id}`);
              }
              return guardou;
            }}
          />
        </>
      )}
    </TreinoGuardado>
  );
}
