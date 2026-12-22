import { router, useLocalSearchParams, type Href } from "expo-router";
import Head from "expo-router/head";
import type { Achada } from "@/dominio/treino/roteiro";
import { copiarTreino } from "@/dominio/treino/treino";
import { TelaDoTreino } from "@/features/calendario/TelaDoTreino";
import { TreinoGuardado } from "@/features/calendario/TreinoGuardado";
import { useRelogio } from "@/features/calendario/useRelogio";
import { useTreinosGuardados } from "@/features/calendario/useTreinosGuardados";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { juntarTaticas } from "@/features/exemplo/juntarTaticas";
import { sortearId } from "@/infraestrutura/aparelho/registros";

export default function RotaDoTreino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { leitura, guardar, tentarDeNovo } = useTreinosGuardados();
  const taticas = juntarTaticas(useTaticasGuardadas().leitura);
  const agora = useRelogio();
  const enderecar = ({ tatica, variante }: Achada): Href => ({
    pathname: "/tatica/[id]",
    params: { id: tatica.id, variante: variante.id, treino: id },
  });

  return (
    <TreinoGuardado
      id={id}
      leitura={taticas === null || agora === null ? "lendo" : leitura}
      aoTentar={tentarDeNovo}
    >
      {(treino, treinos) => (
        <>
          <Head>
            <title>{`${treino.foco} | Prancheta`}</title>
          </Head>
          <TelaDoTreino
            treino={treino}
            hoje={agora!.dia}
            treinos={treinos}
            taticas={taticas!}
            enderecar={enderecar}
            aoAbrirTatica={(achada) => router.push(enderecar(achada))}
            aoEditar={(etapa) =>
              router.push({ pathname: "/treinos/[id]/editar", params: { id, etapa } })
            }
            aoGuardar={guardar}
            aoCopiar={async (dia) => {
              const copia = copiarTreino(treino, { id: sortearId(), dia });
              const guardou = await guardar(copia);
              if (guardou) router.push(`/treinos/${copia.id}`);
              return guardou;
            }}
          />
        </>
      )}
    </TreinoGuardado>
  );
}
