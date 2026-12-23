import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { Topo } from "@/compartilhado/controles/Topo";
import type { Aberto } from "@/compartilhado/lugar/abrirNoLugar";
import { pacote } from "@/compartilhado/lugar/pacote";
import { SemCopia } from "@/compartilhado/lugar/pecas";
import { cores } from "@/compartilhado/tema/tema";
import type { Tatica } from "@/dominio/tatica/tatica";
import { EstaNaoAbriu, NadaAbriu } from "./AvisoDeLeitura";
import { useTaticasGuardadas } from "./useTaticasGuardadas";

type Resto = Omit<ReturnType<typeof useTaticasGuardadas>, "leitura" | "tentarDeNovo"> &
  Aberto<Tatica>;

type Props = {
  id: string;
  /** Não troca por baixo a que a pessoa está editando. */
  emEdicao?: boolean;
  children: (tatica: Tatica, resto: Resto) => ReactNode;
  /** Aparece quando não há tática da pessoa com este id. */
  senao: ReactNode;
};

/** Abre uma tática guardada pela pessoa, ou diz por que não abriu. */
export function TaticaPropria({ id, emEdicao = false, children, senao }: Props) {
  const { leitura, tentarDeNovo, ...resto } = useTaticasGuardadas({
    emEdicao,
    procurado: { tipo: "tatica", id },
  });
  if (leitura === "lendo")
    return (
      <Recado>
        <Carregando texto="Abrindo a tática…" />
      </Recado>
    );
  if (typeof leitura === "string")
    return (
      <Recado>
        <NadaAbriu motivo={leitura} aoTentar={tentarDeNovo} />
      </Recado>
    );
  const { lugar } = resto;
  const guardada = leitura.taticas.find((esta) => esta.id === id);
  const abrir = (tatica: Tatica, aberta: Aberto<Tatica>) =>
    children(tatica, { ...resto, ...aberta });
  const aberta = lugar
    ? pacote().abrirNoLugar({
        lugar,
        tipo: "tatica",
        id,
        guardado: guardada,
        emEdicao,
        abrir,
        emoldurar: (pergunta) => <Recado>{pergunta}</Recado>,
        aoDescartar: tentarDeNovo,
      })
    : guardada && abrir(guardada, { novo: false });
  if (aberta) return aberta;
  const futura = leitura.futuras.includes(id);
  if (!futura && !leitura.danificadas.includes(id)) {
    if (!lugar?.falha) return senao;
    return (
      <Recado>
        <SemCopia lugar={lugar} aoTentar={tentarDeNovo} />
      </Recado>
    );
  }
  return (
    <Recado>
      <EstaNaoAbriu futura={futura} naEquipe={Boolean(lugar?.equipe)} />
    </Recado>
  );
}

/** A tela da tática com um aviso no lugar dela. */
export function Recado({ children }: { children: ReactNode }) {
  return (
    <View style={estilos.tela}>
      <Coluna>
        <Topo titulo="Tática" />
        <View style={estilos.conteudo}>{children}</View>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20 },
});
