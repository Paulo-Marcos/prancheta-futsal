import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { manterCancelamento } from "@/dominio/treino/treino";
import { EditorDeTreino } from "@/features/calendario/EditorDeTreino";
import { TreinoGuardado } from "@/features/calendario/TreinoGuardado";
import { useRelogio } from "@/features/calendario/useRelogio";
import { useTreinosGuardados } from "@/features/calendario/useTreinosGuardados";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { juntarTaticas } from "@/features/exemplo/juntarTaticas";
import { mudarTreino } from "@/infraestrutura/aparelho/treinos";

export default function RotaDeEditarTreino() {
  const { id, etapa } = useLocalSearchParams<{ id: string; etapa?: string }>();
  const { leitura, tentarDeNovo } = useTreinosGuardados({ emEdicao: true });
  const { leitura: daPessoa, marcas } = useTaticasGuardadas();
  const taticas = juntarTaticas(daPessoa);
  const agora = useRelogio();
  return (
    <TreinoGuardado
      id={id}
      leitura={taticas === null || agora === null ? "lendo" : leitura}
      aoTentar={tentarDeNovo}
    >
      {(treino, treinos) => (
        <>
          <Head>
            <title>{`Editar ${treino.foco} | Prancheta`}</title>
          </Head>
          <EditorDeTreino
            treino={treino}
            novo={false}
            etapaInicial={etapa === "roteiro" ? "roteiro" : "dados"}
            hoje={agora!.dia}
            treinos={treinos}
            taticas={taticas!}
            arquivadas={marcas.arquivadas}
            volta={{ para: `/treinos/${id}`, nome: "Voltar para o treino" }}
            aoSalvar={(editado) =>
              mudarTreino(editado, (guardado) => manterCancelamento(editado, guardado))
            }
            aoConcluir={() => router.dismissTo(`/treinos/${id}`)}
          />
        </>
      )}
    </TreinoGuardado>
  );
}
