import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { EditorDeTreino } from "@/features/calendario/EditorDeTreino";
import { TreinoGuardado, VOLTA_AOS_TREINOS } from "@/features/calendario/TreinoGuardado";
import { useRelogio } from "@/features/calendario/useRelogio";
import { useTreinosGuardados } from "@/features/calendario/useTreinosGuardados";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { acharForaDaEscolha, juntarTaticas } from "@/features/exemplo/juntarTaticas";

export default function RotaDeEditarTreino() {
  const { id, etapa } = useLocalSearchParams<{ id: string; etapa?: string }>();
  const { leitura, lugar, guardar, rascunhoDe, tentarDeNovo } = useTreinosGuardados({
    emEdicao: true,
    id,
  });
  const { leitura: daPessoa, marcas } = useTaticasGuardadas({ procurado: { tipo: "treino", id } });
  const taticas = juntarTaticas(daPessoa);
  const agora = useRelogio();
  return (
    <TreinoGuardado
      id={id}
      leitura={taticas === null || agora === null ? "lendo" : leitura}
      lugar={lugar}
      emEdicao
      aoTentar={tentarDeNovo}
    >
      {(treino, { todos, rascunho, novo }) => (
        <>
          <Head>
            <title>{`Editar ${treino.foco} | Prancheta`}</title>
          </Head>
          <EditorDeTreino
            treino={treino}
            novo={novo}
            rascunho={rascunho}
            guarda={rascunhoDe(id)}
            etapaInicial={etapa === "roteiro" ? "roteiro" : "dados"}
            hoje={agora!.dia}
            treinos={todos}
            taticas={taticas!}
            arquivadas={acharForaDaEscolha(marcas, Boolean(lugar?.equipe))}
            volta={
              novo ? VOLTA_AOS_TREINOS : { para: `/treinos/${id}`, nome: "Voltar para o treino" }
            }
            aoSalvar={guardar}
            aoConcluir={() => router.dismissTo(`/treinos/${id}`)}
          />
        </>
      )}
    </TreinoGuardado>
  );
}
