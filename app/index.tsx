import Head from "expo-router/head";
import { useEffect } from "react";
import { ComAbas } from "@/compartilhado/controles/ComAbas";
import { useSurdez } from "@/compartilhado/controles/useEcoDoToque";
import { FaltouParteDoApp } from "@/compartilhado/lugar/FaltouParteDoApp";
import { podeEditar } from "@/compartilhado/lugar/lugar";
import { pacote } from "@/compartilhado/lugar/pacote";
import { SaiuDaEquipe } from "@/compartilhado/lugar/pecas";
import { useEquipeDaLista, useSemSaberDeQuem } from "@/compartilhado/lugar/useEquipeDaLista";
import { AvisoDeLeitura } from "@/features/editor/AvisoDeLeitura";
import { useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { ConviteDeInstalar } from "@/features/instalar/ConviteDeInstalar";
import { TelaDeTaticas } from "@/features/taticas/TelaDeTaticas";
import { CartaoDoTutorial, LinkDoTutorial } from "@/features/tutorial/CartaoDoTutorial";
import { useTutorial } from "@/features/tutorial/useTutorial";
import { mostrarOsCartoes } from "@/infraestrutura/aparelho/arquivadasNaAbertura";

export default function Inicio() {
  const { leitura, lugar, marcas, tentarDeNovo } = useTaticasGuardadas();
  useEffect(() => {
    if (leitura !== "lendo") mostrarOsCartoes();
  }, [leitura]);
  const lida = typeof leitura === "string" ? null : leitura;
  const tutorial = useTutorial();
  const { surda, ensurdecer } = useSurdez();
  const equipe = useEquipeDaLista(leitura === "lendo", lugar);
  const naEquipe = equipe !== null;
  const semSaber = useSemSaberDeQuem(leitura === "lendo");
  // A pessoa tem equipe e ela não abriu: mostrar a lista de quem não tem esconderia isso.
  const faltou = leitura === "faltou parte";
  const daEquipe =
    lugar && pacote().montarLista({ lugar, lista: "táticas", lida, reler: tentarDeNovo });
  // Um aviso de cada vez: primeiro o que a lista da equipe diz, depois o tutorial, e por último instalar.
  const semAviso = !faltou && !daEquipe?.avisa;
  // O cartão não sai da tela por algo que só se sabe depois de ela aparecer: ver `ocupada`.
  const semLugar = faltou || daEquipe?.ocupada || semSaber || (naEquipe && leitura === "lendo");
  const cabeInstalar = semAviso && leitura !== "lendo" && tutorial === "fora";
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
            taticas={[
              ...(lida?.taticas ?? []),
              ...(naEquipe || faltou || semSaber ? [] : TATICAS_DE_EXEMPLO),
            ]}
            marcas={marcas}
            podeCriar={!faltou && !semSaber && podeEditar({ equipe })}
            onde={lugar ? (lugar.equipe?.id ?? "celular") : undefined}
            lugar={daEquipe?.escolha}
            faixa={daEquipe?.faixa}
            vazio={
              faltou ? (
                <FaltouParteDoApp aoTentar={tentarDeNovo} />
              ) : naEquipe || semSaber ? (
                (daEquipe?.noLugarDela ?? null)
              ) : undefined
            }
            convite={
              <>
                {daEquipe?.pendentes}
                {!faltou && (
                  <AvisoDeLeitura leitura={leitura} naEquipe={naEquipe} aoTentar={tentarDeNovo} />
                )}
                {!semLugar && <CartaoDoTutorial tutorial={tutorial} aoDispensar={ensurdecer} />}
                {cabeInstalar && <ConviteDeInstalar />}
              </>
            }
            fim={<LinkDoTutorial />}
            semToque={surda}
          />
        )}
      </ComAbas>
    </>
  );
}
