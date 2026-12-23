import Head from "expo-router/head";
import { useEffect } from "react";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { FaltouParteDoApp } from "@/compartilhado/lugar/FaltouParteDoApp";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { pacote } from "@/compartilhado/lugar/pacote";
import { SaiuDaEquipe } from "@/compartilhado/lugar/pecas";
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
  // A pessoa tem equipe e ela não abriu: mostrar a lista de quem não tem esconderia isso.
  const faltou = leitura === "faltou parte";
  const daEquipe =
    lugar &&
    pacote().montarLista({
      lugar,
      lista: "táticas",
      vazia:
        lida !== null && lida.taticas.length + lida.danificadas.length + lida.futuras.length === 0,
      reler: tentarDeNovo,
    });
  // Um aviso de cada vez: o da lista e o da equipe vazia pedem algo à pessoa antes deste.
  const cabeConvite =
    leitura !== "lendo" && !faltou && !daEquipe?.avisa && !(naEquipe && lida?.taticas.length === 0);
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
            taticas={[...(lida?.taticas ?? []), ...(naEquipe || faltou ? [] : TATICAS_DE_EXEMPLO)]}
            marcas={marcas}
            podeCriar={!faltou && podeEditar({ equipe })}
            onde={lugar ? (lugar.equipe?.id ?? "celular") : undefined}
            lugar={daEquipe?.escolha}
            faixa={daEquipe?.faixa}
            vazio={
              faltou ? (
                <FaltouParteDoApp aoTentar={tentarDeNovo} />
              ) : naEquipe ? (
                (daEquipe?.noLugarDela ?? null)
              ) : undefined
            }
            convite={
              <>
                {daEquipe?.pendentes}
                {!faltou && (
                  <AvisoDeLeitura leitura={leitura} naEquipe={naEquipe} aoTentar={tentarDeNovo} />
                )}
                {cabeConvite && <ConviteDeInstalar />}
              </>
            }
          />
        )}
      </ComAbas>
    </>
  );
}
