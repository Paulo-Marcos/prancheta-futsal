import { useSyncExternalStore, type ComponentProps } from "react";
import { router, useLocalSearchParams, type Href } from "expo-router";
import Head from "expo-router/head";
import { acharOndeEdita, podeEditar } from "@/compartilhado/lugar/lugar";
import { TaticaPropria } from "@/features/editor/TaticaPropria";
import { useMarcasDeExemplo, useTaticasGuardadas } from "@/features/editor/useTaticasGuardadas";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import type { Origem } from "@/features/taticas/enderecarTatica";
import type { Arquivo } from "@/features/taticas/FolhaDoArquivo";
import { TelaDaTatica } from "@/features/taticas/TelaDaTatica";
import { TelaNaoEncontrada } from "@/features/taticas/TelaNaoEncontrada";
import { conferirUso } from "@/infraestrutura/aparelho/treinos";

export function generateStaticParams() {
  return TATICAS_DE_EXEMPLO.map(({ id }) => ({ id }));
}

/** Vindo do roteiro de um treino, diz a variante a abrir e para onde voltar. */
type Endereco = { id: string } & Origem;

export default function RotaDaTatica() {
  const { id, variante, treino } = useLocalSearchParams<Endereco>();
  const origem = useNoAparelho() ? { variante, treino } : {};
  const exemplo = TATICAS_DE_EXEMPLO.find((este) => este.id === id);
  if (exemplo) return <DeExemplo origem={origem} tatica={exemplo} />;
  return (
    <TaticaPropria id={id} senao={<TelaNaoEncontrada />}>
      {(tatica, guardadas) => <Propria origem={origem} tatica={tatica} guardadas={guardadas} />}
    </TaticaPropria>
  );
}

/**
 * Não espera o aparelho para aparecer: dele só vem o que a pessoa marcou nela. É do app, e não de um
 * lugar; quem está numa equipe só a abre por um treino que veio do celular.
 */
function DeExemplo({ tatica, origem }: Pick<PaginaProps, "tatica" | "origem">) {
  const { marcas, marcar } = useMarcasDeExemplo();
  const { lugar } = useTaticasGuardadas();
  return (
    <Pagina
      tatica={tatica}
      origem={origem}
      podeCopiar={podeEditar(lugar)}
      estudo={{
        marcado: marcas.estudadas.has(tatica.id),
        aoMarcar: (marcado) => marcar("estudo", tatica.id, marcado),
      }}
      arquivo={
        lugar?.equipe
          ? undefined
          : {
              arquivada: marcas.arquivadas.has(tatica.id),
              aoArquivar: (arquivada) => marcar("arquivo", tatica.id, arquivada),
              aoConferirUso: () => conferirUso(tatica.id),
              // A folha nunca oferece: ela vem com o app.
              aoApagar: async () => "recusou",
            }
      }
    />
  );
}

type PropriaProps = Pick<PaginaProps, "tatica" | "origem"> & {
  guardadas: Pick<
    ReturnType<typeof useTaticasGuardadas>,
    "lugar" | "marcas" | "marcar" | "conferirUso" | "apagar"
  >;
};

/** Da pessoa ou da equipe em que ela está. */
function Propria({ tatica, origem, guardadas }: PropriaProps) {
  const { lugar, marcas, marcar, conferirUso: conferir, apagar } = guardadas;
  const equipe = lugar?.equipe;
  const edita = podeEditar(lugar);
  const { id } = tatica;
  const levarPara = equipe ? undefined : acharOndeEdita(lugar)[0];
  return (
    <Pagina
      tatica={tatica}
      origem={origem}
      editavel={edita}
      podeCopiar={edita}
      semVideo={Boolean(equipe)}
      aoLevar={
        levarPara &&
        (() => router.push({ pathname: "/levar", params: { equipe: levarPara.id, tatica: id } }))
      }
      estudo={{
        marcado: marcas.estudadas.has(id),
        aoMarcar: (marcado) => marcar("estudo", id, marcado),
        turma:
          equipe && edita
            ? {
                pessoas: equipe.membros,
                estudaram: lugar.estudos.get(id) ?? new Set(),
                emDia: lugar.falha === null,
              }
            : undefined,
      }}
      arquivo={
        edita
          ? {
              arquivada: marcas.arquivadas.has(id),
              aoArquivar: (arquivada) => marcar("arquivo", id, arquivada),
              aoConferirUso: () => conferir(id),
              aoApagar: () => apagar(id),
              equipe: equipe?.nome,
            }
          : undefined
      }
    />
  );
}

/**
 * A página exportada não conhece o que vem depois do `?`. O primeiro desenho no navegador precisa ser
 * igual a ela, e só o seguinte usa o endereço.
 */
function useNoAparelho(): boolean {
  return useSyncExternalStore(
    SEM_AVISO,
    () => true,
    () => false,
  );
}

const SEM_AVISO = () => () => undefined;

type PaginaProps = Pick<
  ComponentProps<typeof TelaDaTatica>,
  "tatica" | "editavel" | "podeCopiar" | "aoLevar" | "estudo" | "semVideo"
> & {
  origem: Origem;
  arquivo?: Omit<Arquivo, "aoConcluir">;
};

function Pagina({ origem, arquivo, ...props }: PaginaProps) {
  const { tatica } = props;
  const { variante, treino } = origem;
  const deTreino: Href | undefined = treino ? `/treinos/${treino}` : undefined;
  return (
    <>
      <Head>
        <title>{`${tatica.nome} | Prancheta`}</title>
      </Head>
      {/* Tática editada recomeça: o passo e a variante de antes podem não existir mais. Outra variante
          no endereço também. */}
      <TelaDaTatica
        key={JSON.stringify([tatica, variante])}
        {...props}
        varianteInicial={variante}
        origem={origem}
        arquivo={arquivo && { ...arquivo, aoConcluir: () => router.dismissTo(deTreino ?? "/") }}
        volta={deTreino ? { para: deTreino, nome: "Voltar para o treino" } : undefined}
      />
    </>
  );
}
