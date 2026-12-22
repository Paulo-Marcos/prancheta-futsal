import { router } from "expo-router";
import Head from "expo-router/head";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { EscolhaDeLugar } from "@/compartilhado/lugar/EscolhaDeLugar";
import { FaixaDoLugar, precisaDeFaixa, SemCopia } from "@/compartilhado/lugar/FaixaDoLugar";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { Pendentes } from "@/compartilhado/lugar/Pendentes";
import { SaiuDaEquipe } from "@/compartilhado/lugar/SaiuDaEquipe";
import { useEquipeDaLista } from "@/compartilhado/lugar/useEquipeDaLista";
import { TelaDeTreinos } from "@/features/calendario/TelaDeTreinos";
import { useRelogio } from "@/features/calendario/useRelogio";
import { useTreinosGuardados } from "@/features/calendario/useTreinosGuardados";

export default function RotaDosTreinos() {
  const { leitura, lugar, tentarDeNovo } = useTreinosGuardados();
  const equipe = useEquipeDaLista(leitura === "lendo", lugar);
  const agora = useRelogio();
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
            podeMarcar={podeEditar({ equipe })}
            equipeId={lugar?.equipe?.id}
            lugar={
              lugar && (
                <EscolhaDeLugar lugar={lugar} oQue={["treino", "treinos"]} aoMudar={tentarDeNovo} />
              )
            }
            faixa={precisaDeFaixa(lugar) && <FaixaDoLugar lugar={lugar} />}
            pendentes={<Pendentes lugar={lugar} aoMudar={tentarDeNovo} />}
            semCopia={lugar?.semCopia && <SemCopia lugar={lugar} aoTentar={tentarDeNovo} />}
            aoTentar={tentarDeNovo}
            aoMarcar={(dia) => router.push({ pathname: "/treinos/novo", params: { dia } })}
          />
        )}
      </ComAbas>
    </>
  );
}
