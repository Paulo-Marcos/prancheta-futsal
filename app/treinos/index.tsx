import { router } from "expo-router";
import Head from "expo-router/head";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { pacote } from "@/compartilhado/lugar/pacote";
import { SaiuDaEquipe } from "@/compartilhado/lugar/pecas";
import { useEquipeDaLista } from "@/compartilhado/lugar/useEquipeDaLista";
import { TelaDeTreinos } from "@/features/calendario/TelaDeTreinos";
import { useRelogio } from "@/features/calendario/useRelogio";
import { useTreinosGuardados } from "@/features/calendario/useTreinosGuardados";

export default function RotaDosTreinos() {
  const { leitura, lugar, tentarDeNovo } = useTreinosGuardados();
  const equipe = useEquipeDaLista(leitura === "lendo", lugar);
  const agora = useRelogio();
  const daEquipe =
    lugar && pacote().montarLista({ lugar, lista: "treinos", vazia: false, reler: tentarDeNovo });
  const saida = typeof leitura === "string" ? null : leitura.saida;
  return (
    <>
      <Head>
        <title>Treinos | Prancheta</title>
      </Head>
      <ComAbas aberta="treinos">
        {saida ? (
          <SaiuDaEquipe titulo="Treinos" saida={saida} aoVer={tentarDeNovo} />
        ) : (
          <TelaDeTreinos
            leitura={leitura}
            agora={agora}
            podeMarcar={leitura !== "faltou parte" && podeEditar({ equipe })}
            equipeId={lugar?.equipe?.id}
            lugar={daEquipe?.escolha}
            faixa={daEquipe?.faixa}
            pendentes={daEquipe?.pendentes}
            semCopia={daEquipe?.noLugarDela}
            aoTentar={tentarDeNovo}
            aoMarcar={(dia) => router.push({ pathname: "/treinos/novo", params: { dia } })}
          />
        )}
      </ComAbas>
    </>
  );
}
