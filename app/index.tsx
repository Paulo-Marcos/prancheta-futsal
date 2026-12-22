import Head from "expo-router/head";
import { useEffect } from "react";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { EquipeVazia } from "@/compartilhado/lugar/EquipeVazia";
import { EscolhaDeLugar } from "@/compartilhado/lugar/EscolhaDeLugar";
import { FaixaDoLugar, precisaDeFaixa, SemCopia } from "@/compartilhado/lugar/FaixaDoLugar";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { Pendentes } from "@/compartilhado/lugar/Pendentes";
import { SaiuDaEquipe } from "@/compartilhado/lugar/SaiuDaEquipe";
import { useEquipeDaLista } from "@/compartilhado/lugar/useEquipeDaLista";
import { AvisoDeLeitura } from "@/features/editor/AvisoDeLeitura";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { ConviteDeInstalar } from "@/features/instalar/ConviteDeInstalar";
import { TelaDeTaticas } from "@/features/taticas/TelaDeTaticas";
import { mostrarOsCartoes } from "@/infraestrutura/aparelho/arquivadasNaAbertura";

export default function Inicio() {
  const { leitura, lugar, marcas, tentarDeNovo } = useTaticasGuardadas();
  useEffect(() => {
    if (leitura !== "lendo") mostrarOsCartoes();
  }, [leitura]);
  const lida = typeof leitura === "string" ? null : leitura;
  const equipe = useEquipeDaLista(leitura === "lendo", lugar);
  const naEquipe = equipe !== null;
  const semNenhuma = lida !== null && lida.danificadas.length + lida.futuras.length === 0;
  return (
    <>
      <Head>
        <title>Táticas | Prancheta</title>
      </Head>
      <ComAbas aberta="taticas">
        {lida?.saida ? (
          <SaiuDaEquipe titulo="Táticas" saida={lida.saida} aoVer={tentarDeNovo} />
        ) : (
          <TelaDeTaticas
            taticas={[...(lida?.taticas ?? []), ...(naEquipe ? [] : TATICAS_DE_EXEMPLO)]}
            marcas={marcas}
            podeCriar={podeEditar({ equipe })}
            onde={lugar ? (lugar.equipe?.id ?? "celular") : undefined}
            lugar={
              lugar && (
                <EscolhaDeLugar lugar={lugar} oQue={["tática", "táticas"]} aoMudar={tentarDeNovo} />
              )
            }
            faixa={precisaDeFaixa(lugar) && <FaixaDoLugar lugar={lugar} />}
            vazio={
              !naEquipe ? undefined : lugar?.semCopia ? (
                <SemCopia lugar={lugar} aoTentar={tentarDeNovo} />
              ) : lugar && semNenhuma ? (
                <EquipeVazia lugar={lugar} />
              ) : null
            }
            convite={
              <>
                <Pendentes lugar={lugar} aoMudar={tentarDeNovo} />
                <AvisoDeLeitura leitura={leitura} naEquipe={naEquipe} aoTentar={tentarDeNovo} />
                {/* A equipe vazia já tem o que pedir à pessoa, e os dois não cabem na tela menor. */}
                {!(naEquipe && lida?.taticas.length === 0) && <ConviteDeInstalar />}
              </>
            }
          />
        )}
      </ComAbas>
    </>
  );
}
