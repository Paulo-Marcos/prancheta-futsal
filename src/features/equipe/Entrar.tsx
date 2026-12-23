import { StyleSheet, View } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Icone, type NomeDeIcone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { Falha } from "@/dominio/equipe/falhas";
import { BotaoDoGoogle } from "./BotaoDoGoogle";
import { fraseDaEntrada } from "./frases";
import { Abertura, Corpo, Pagina } from "./Pagina";
import { useEntrar } from "./useEntrar";

const MOTIVOS: readonly [NomeDeIcone, string][] = [
  ["quadra", "Você cria a tática, e ela aparece para a equipe."],
  ["calendario", "Cada um sabe o que vem no próximo treino."],
  ["certo", "Você vê quem já estudou."],
];

type Props = {
  /** Por que a última tentativa não deu. */
  falhaDaVolta: Falha | null;
  /** A pessoa acabou de excluir a conta. */
  excluiu: boolean;
};

/** Antes de entrar: para que serve a equipe, e o que o app guarda de quem entra. */
export function Entrar({ falhaDaVolta, excluiu }: Props) {
  const { abrindo, falha, entrar } = useEntrar("/equipe", falhaDaVolta);
  return (
    <Pagina>
      <Corpo>
        <Abertura
          titulo="Todo mundo vendo a mesma tática"
          texto="Crie a equipe, mande o link no grupo e pronto."
        />
        {falha ? (
          <Alerta {...fraseDaEntrada(falha)} />
        ) : excluiu ? (
          <Texto role="status" tamanho={16} peso={600}>
            Sua conta foi excluída.
          </Texto>
        ) : (
          <View role="list" style={estilos.motivos}>
            {MOTIVOS.map(([icone, texto]) => (
              <View key={icone} role="listitem" style={estilos.motivo}>
                <View style={estilos.icone}>
                  <Icone nome={icone} cor={cores.marinho} tamanho={22} />
                </View>
                <Texto tamanho={16} peso={500} style={estilos.texto}>
                  {texto}
                </Texto>
              </View>
            ))}
          </View>
        )}
        <View style={estilos.pe}>
          <BotaoDoGoogle abrindo={abrindo} aoTocar={entrar} />
          <Texto tamanho={14} cor={cores.suave} style={estilos.promessa}>
            Guardamos só seu nome, foto e e-mail. O que está neste celular continua aqui.
          </Texto>
        </View>
      </Corpo>
    </Pagina>
  );
}

const estilos = StyleSheet.create({
  motivos: { gap: 12 },
  motivo: { flexDirection: "row", alignItems: "center", gap: 12 },
  icone: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: cores.azulClaro,
    alignItems: "center",
    justifyContent: "center",
  },
  texto: { flex: 1, lineHeight: 21.6 },
  pe: { marginTop: "auto", gap: 10 },
  promessa: { textAlign: "center" },
});
