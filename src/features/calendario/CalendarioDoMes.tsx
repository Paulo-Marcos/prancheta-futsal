import { Pressable, StyleSheet, View } from "react-native";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores } from "@/compartilhado/tema/tema";
import {
  DIAS_CURTOS,
  mesDe,
  nomearDia,
  nomearMes,
  numeroDoDia,
  semanasDoMes,
  somarMeses,
  type Dia,
  type Mes,
} from "@/dominio/treino/dia";
import type { Treino } from "@/dominio/treino/treino";
import { useDiasPorTeclado } from "./useDiasPorTeclado";

type Props = {
  mes: Mes;
  aoTrocarMes: (mes: Mes) => void;
  hoje: Dia;
  /** O dia escolhido ou à mostra, cheio de azul. */
  marcado: Dia | null;
  /** O que o marcado é nesta tela, para quem não vê o azul. */
  dizerMarcado: string;
  /** Ocupa a altura de seis semanas em qualquer mês, para as setas não andarem sob o dedo. */
  alturaFixa?: boolean;
  treinos: readonly Treino[];
  aoTocar: (dia: Dia) => void;
};

/** Um mês inteiro, de segunda a domingo. Ponto é treino; xis é treino cancelado. */
export function CalendarioDoMes(props: Props) {
  const {
    mes,
    aoTrocarMes,
    hoje,
    marcado,
    dizerMarcado,
    alturaFixa = false,
    treinos,
    aoTocar,
  } = props;
  const inicial = [marcado, hoje].find((dia) => dia !== null && mesDe(dia) === mes);
  const noTeclado = useDiasPorTeclado({ mes, inicial: inicial ?? `${mes}-01`, aoTrocarMes });
  return (
    <View role="group" aria-label={`Calendário, ${nomearMes(mes)}`}>
      <View style={estilos.topo}>
        <Seta icone="volta" nome="Mês anterior" aoTocar={() => aoTrocarMes(somarMeses(mes, -1))} />
        <Texto role="heading" aria-level={2} aria-live="polite" tamanho={17} peso={700}>
          {nomearMes(mes)}
        </Texto>
        <Seta icone="avanca" nome="Próximo mês" aoTocar={() => aoTrocarMes(somarMeses(mes, 1))} />
      </View>
      <View aria-hidden style={estilos.semana}>
        {DIAS_CURTOS.map((nome) => (
          <Texto key={nome} tamanho={13} peso={600} cor={cores.suave} style={estilos.nome}>
            {nome}
          </Texto>
        ))}
      </View>
      <View testID="semanas" style={alturaFixa && estilos.seisSemanas}>
        {semanasDoMes(mes).map((semana, linha) => (
          <View key={linha} style={estilos.semana}>
            {semana.map((dia, coluna) =>
              dia === null ? (
                <View key={coluna} style={estilos.casa} />
              ) : (
                <CasaDoDia
                  key={dia}
                  {...noTeclado(dia)}
                  dia={dia}
                  ehHoje={dia === hoje}
                  marcado={dia === marcado}
                  dizerMarcado={dizerMarcado}
                  treinos={treinos.filter((treino) => treino.dia === dia)}
                  aoTocar={() => aoTocar(dia)}
                />
              ),
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

type SetaProps = { icone: NomeDeIcone; nome: string; aoTocar: () => void };

function Seta({ icone, nome, aoTocar }: SetaProps) {
  return (
    <Pressable role="button" aria-label={nome} onPress={aoTocar} style={estilos.seta}>
      <Icone nome={icone} cor={cores.azul} tamanho={22} />
    </Pressable>
  );
}

type CasaProps = ReturnType<ReturnType<typeof useDiasPorTeclado>> & {
  dia: Dia;
  ehHoje: boolean;
  marcado: boolean;
  dizerMarcado: string;
  treinos: readonly Treino[];
  aoTocar: () => void;
};

function CasaDoDia(props: CasaProps) {
  const { dia, ehHoje, marcado, dizerMarcado, treinos, aoTocar, ...noTeclado } = props;
  const valendo = treinos.some(({ cancelado }) => !cancelado);
  const cancelado = treinos.some((treino) => treino.cancelado);
  return (
    <Pressable
      {...noTeclado}
      role="button"
      aria-label={descreverDia({ dia, ehHoje, marcado, dizerMarcado, treinos })}
      onPress={aoTocar}
      style={[estilos.casa, estilos.dia, ehHoje && estilos.hoje, marcado && estilos.marcado]}
    >
      <Texto
        tamanho={16}
        peso={valendo || marcado ? 800 : 400}
        cor={marcado ? cores.cartao : cores.tinta}
        style={estilos.numero}
      >
        {numeroDoDia(dia)}
      </Texto>
      <View style={estilos.sinais}>
        {valendo && <View style={[estilos.ponto, marcado && estilos.pontoClaro]} />}
        {cancelado && (
          <View testID={`cancelado-${dia}`} style={estilos.xis}>
            <Icone
              nome="fechar"
              cor={marcado ? cores.cartao : cores.erro}
              tamanho={12}
              espessura={4}
            />
          </View>
        )}
      </View>
    </Pressable>
  );
}

type Descricao = Pick<CasaProps, "dia" | "ehHoje" | "marcado" | "dizerMarcado" | "treinos">;

/** O dia inteiro numa frase, para quem não vê a grade. */
function descreverDia({ dia, ehHoje, marcado, dizerMarcado, treinos }: Descricao): string {
  return [
    `${nomearDia(dia)} de ${dia.slice(0, 4)}`,
    ...(ehHoje ? ["hoje"] : []),
    ...(marcado ? [dizerMarcado] : []),
    ...treinos.map(
      ({ foco, cancelado }) => `${cancelado ? "treino cancelado" : "treino"}: ${foco}`,
    ),
  ].join(", ");
}

const estilos = StyleSheet.create({
  topo: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  seta: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  semana: { flexDirection: "row" },
  seisSemanas: { minHeight: 6 * alturas.toque },
  nome: { flex: 1, textAlign: "center", paddingBottom: 2 },
  // A borda existe em todas, para a de hoje não ficar mais larga que as outras.
  casa: { flex: 1, height: alturas.toque, borderWidth: 1.5, borderColor: "transparent" },
  dia: { borderRadius: 12, alignItems: "center", justifyContent: "center", gap: 1 },
  hoje: { borderColor: cores.azul },
  marcado: { backgroundColor: cores.azul },
  numero: { lineHeight: 20 },
  sinais: { height: 8, flexDirection: "row", alignItems: "center", gap: 3 },
  ponto: { width: 6, height: 6, borderRadius: 3, backgroundColor: cores.azul },
  pontoClaro: { backgroundColor: cores.cartao },
  xis: { marginVertical: -2 },
});
