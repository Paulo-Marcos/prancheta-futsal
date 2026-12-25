import { router, useLocalSearchParams } from "expo-router";
import Head from "expo-router/head";
import { useState } from "react";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { relerAsAbertas } from "@/compartilhado/useLeitura";
import { PrimeiroPasso } from "@/features/editor/PrimeiroPasso";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TelaDaTatica } from "@/features/taticas/TelaDaTatica";
import { montarGuardada } from "@/features/tutorial/guardada";
import { TATICA_DO_TUTORIAL } from "@/features/tutorial/tatica";
import { TelaDoTutorial } from "@/features/tutorial/TelaDoTutorial";
import { sortearId } from "@/infraestrutura/aparelho/registros";

const EM_EDICAO = { emEdicao: true };

export default function RotaDeComoUsar() {
  const { recomecar } = useLocalSearchParams<{ recomecar?: string }>();
  const { leitura, lugar, guardar } = useTaticasGuardadas(EM_EDICAO);
  // Um só por visita: tentar de novo não pode fazer duas.
  const [id] = useState(sortearId);
  // Sem saber onde a pessoa está, a tática iria parar no lugar errado.
  const sabeOnde = leitura !== "lendo" && leitura !== "faltou parte";
  const outras = typeof leitura === "string" ? [] : leitura.taticas;

  return (
    <>
      <Head>
        <title>Como usar | Prancheta</title>
      </Head>
      <TelaDoTutorial
        recomecar={recomecar !== undefined}
        estudar={(guia) => <TelaDaTatica tatica={TATICA_DO_TUTORIAL} guia={guia} />}
        criar={(tarefa) => <PrimeiroPasso {...tarefa} />}
        guardar={
          sabeOnde && podeEditar(lugar)
            ? {
                naEquipe: Boolean(lugar?.equipe),
                guardar: (desenho) =>
                  guardar(montarGuardada(id, desenho, outras)).finally(relerAsAbertas),
                aoGuardar: () => router.replace(`/tatica/${id}/editar`),
              }
            : undefined
        }
      />
    </>
  );
}
