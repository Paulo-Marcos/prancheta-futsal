import { useCallback, useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Aviso } from "@/compartilhado/controles/Aviso";
import { Carregando } from "@/compartilhado/controles/Carregando";
import { Coluna } from "@/compartilhado/controles/Coluna";
import { buscarPacote, type Pacote } from "@/compartilhado/lugar/pacote";
import { cores } from "@/compartilhado/tema/tema";
import { buscarTelas, type Telas } from "./buscarTelas";

type Trazido = Telas & Pick<Pacote, "TelaDeLevar">;
type Props = { children: (telas: Trazido) => ReactNode };

async function trazer(): Promise<Trazido> {
  const [telas, { TelaDeLevar }] = await Promise.all([buscarTelas!(), buscarPacote()]);
  return { ...telas, TelaDeLevar };
}

/**
 * Mostra uma tela da equipe assim que o código dela chega. Este arquivo vai na abertura do app: por
 * isso a frase dele fica aqui, e não com as outras. As telas usam o que guarda as táticas da equipe, para
 * entrar e sair sem perder nenhuma: ele chega junto.
 */
export function SobDemanda({ children }: Props) {
  const margens = useSafeAreaInsets();
  const [telas, setTelas] = useState<Trazido | "buscando" | "falhou">("buscando");
  const buscar = useCallback(() => {
    trazer().then(setTelas, () => setTelas("falhou"));
  }, []);
  useEffect(buscar, [buscar]);

  if (typeof telas === "object") return children(telas);
  function tentarDeNovo() {
    setTelas("buscando");
    buscar();
  }
  return (
    <View style={estilos.tela}>
      <Coluna style={{ paddingTop: margens.top }}>
        <View style={estilos.recado}>
          {telas === "falhou" ? (
            <Aviso
              icone="semSinal"
              titulo="Não abriu"
              texto="Faltou baixar uma parte do app. Confira o sinal e tente de novo. Se continuar assim, feche o app e abra outra vez."
              acao={{ nome: "Tentar de novo", aoTocar: tentarDeNovo, tipo: "secundario" }}
            />
          ) : (
            <Carregando texto="Abrindo…" />
          )}
        </View>
      </Coluna>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  recado: { padding: 20 },
});
