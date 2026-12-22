import { StyleSheet, View } from "react-native";
import { Botao } from "@/compartilhado/controles/Botao";
import { Ficha } from "@/compartilhado/controles/Chips";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { useOpcoesPorTeclado } from "@/compartilhado/controles/useOpcoesPorTeclado";
import { cores } from "@/compartilhado/tema/tema";
import { montarHora, partesDaHora, type Hora } from "@/dominio/treino/hora";

const HORAS = Array.from({ length: 24 }, (_, hora) => hora);
const MINUTOS = [0, 15, 30, 45];
const POR_LINHA = 6;

type Props = {
  titulo: string;
  apoio?: string;
  hora: Hora;
  aoEscolher: (hora: Hora) => void;
  aoFechar: () => void;
};

/** As 24 horas à vista: dois toques bastam para qualquer horário. */
export function EscolhaDeHora({ titulo, apoio, hora, aoEscolher, aoFechar }: Props) {
  const { horas, minutos } = partesDaHora(hora);
  return (
    <Gaveta titulo={titulo} apoio={apoio} comFechar aoFechar={aoFechar}>
      <Grade
        nome="Hora"
        valores={HORAS}
        escolhido={horas}
        comFoco
        nomear={(valor) => `${valor}h`}
        aoEscolher={(valor) => aoEscolher(montarHora(valor, minutos))}
      />
      <Grade
        nome="Minutos"
        valores={MINUTOS}
        escolhido={minutos}
        nomear={(valor) => String(valor).padStart(2, "0")}
        aoEscolher={(valor) => aoEscolher(montarHora(horas, valor))}
      />
      <Botao aoTocar={aoFechar}>Pronto</Botao>
    </Gaveta>
  );
}

type GradeProps = {
  nome: string;
  valores: readonly number[];
  escolhido: number;
  nomear: (valor: number) => string;
  aoEscolher: (valor: number) => void;
  /** Abre com o foco na escolhida. */
  comFoco?: boolean;
};

function Grade(props: GradeProps) {
  const { nome, valores, escolhido, nomear, aoEscolher, comFoco = false } = props;
  const linhas = Array.from({ length: Math.ceil(valores.length / POR_LINHA) }, (_, i) => i);
  const porLinha = linhas.length > 1 ? POR_LINHA : 1;
  const opcao = useOpcoesPorTeclado({ valores, escolhido, aoEscolher, porLinha, comFoco });
  return (
    <View role="radiogroup" aria-label={nome} style={estilos.grade}>
      <Texto tamanho={14} peso={700} cor={cores.suave}>
        {nome}
      </Texto>
      {linhas.map((linha) => (
        <View key={linha} style={estilos.linha}>
          {valores.slice(linha * POR_LINHA, (linha + 1) * POR_LINHA).map((valor, coluna) => (
            <Ficha
              key={valor}
              {...opcao(linha * POR_LINHA + coluna)}
              role="radio"
              aria-checked={valor === escolhido}
              nome={nomear(valor)}
              marcada={valor === escolhido}
              style={estilos.opcao}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  grade: { gap: 6 },
  linha: { flexDirection: "row", gap: 6 },
  opcao: { flex: 1, paddingHorizontal: 0, borderRadius: 12 },
});
