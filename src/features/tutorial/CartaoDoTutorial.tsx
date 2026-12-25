import { Link } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { alturas, cores, raios } from "@/compartilhado/tema/tema";
import { ID_DO_CARTAO, marcarTutorial, type Tutorial } from "@/infraestrutura/aparelho/tutorial";
import { PARTES, RESUMO } from "./partes";

type Props = {
  tutorial: Tutorial | "lendo";
  /** O segundo toque de um toque duplo cairia no que sobe para o lugar do cartão. */
  aoDispensar: () => void;
};

/**
 * Convida quem chega e devolve quem parou no meio à parte em que estava. Vem na página exportada, antes de
 * se saber de quem é o aparelho: ver `PREPARAR_O_TUTORIAL`.
 */
export function CartaoDoTutorial({ tutorial, aoDispensar }: Props) {
  if (tutorial === "fora") return null;
  const [titulo, apoio] = descrever(tutorial);
  return (
    <View id={ID_DO_CARTAO} role="complementary" aria-label="Como usar" style={estilos.cartao}>
      <Link href="/como-usar" asChild>
        <Pressable style={estilos.convite}>
          <View style={estilos.icone}>
            <Icone nome="reproduzir" cor={cores.azul} tamanho={20} />
          </View>
          <View style={estilos.nome}>
            <Texto tamanho={16} peso={700} cor={cores.cartao} style={estilos.titulo}>
              {titulo}
            </Texto>
            <Texto tamanho={14} cor={cores.suaveNoMarinho} style={estilos.apoio}>
              {apoio}
            </Texto>
          </View>
        </Pressable>
      </Link>
      <Pressable
        role="button"
        aria-label="Dispensar"
        onPress={() => {
          aoDispensar();
          marcarTutorial("dispensado");
        }}
        style={estilos.dispensar}
      >
        <Icone nome="fechar" cor={cores.cartao} tamanho={20} espessura={2.2} />
      </Pressable>
    </View>
  );
}

function descrever(tutorial: Exclude<Tutorial, "fora"> | "lendo"): [titulo: string, apoio: string] {
  if (tutorial === "lendo" || tutorial === "novo") return ["Novo por aqui?", RESUMO];
  const { numero, nome } = PARTES[tutorial];
  return ["Continue de onde parou", `Parte ${numero} de 3 · ${nome}`];
}

/** Fica no fim da lista para sempre, e começa do começo. */
export function LinkDoTutorial() {
  return (
    <Link href="/como-usar?recomecar=sim" asChild>
      <Pressable style={estilos.link}>
        <Icone nome="reproduzir" cor={cores.azul} tamanho={20} />
        <Texto tamanho={16} peso={700} cor={cores.azul}>
          Como usar o app
        </Texto>
      </Pressable>
    </Link>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 14,
    borderRadius: raios.cartao,
    backgroundColor: cores.marinho,
  },
  convite: {
    flex: 1,
    minHeight: 68,
    borderRadius: raios.botao,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  icone: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: cores.cartao,
    alignItems: "center",
    justifyContent: "center",
  },
  nome: { flex: 1 },
  titulo: { lineHeight: 20.8 },
  apoio: { lineHeight: 18.2 },
  dispensar: {
    width: alturas.toque,
    height: alturas.toque,
    borderRadius: raios.botao,
    alignItems: "center",
    justifyContent: "center",
  },
  link: {
    minHeight: 48,
    borderRadius: raios.botao,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
});
