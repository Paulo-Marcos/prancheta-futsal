import { useRef, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { copiar, enviar, podeCopiar, podeEnviar } from "@/infraestrutura/aparelho/compartilhar";
import { Botao } from "./Botao";
import { CampoDeTexto } from "./CampoDeTexto";

type Situacao = "copiado" | "nao copiou" | "nao enviou" | null;

type Props = {
  /** O que vai junto do link na conversa. */
  titulo: string;
  /** Do campo com o link inteiro, que só aparece quando o aparelho não copia nem envia. */
  rotulo: string;
  endereco: string;
  /** O que se lê acima dos botões enquanto nada deu errado. */
  children: ReactNode;
};

/** As duas maneiras de mandar um link: a conversa ou a área de cópia. */
export function EnvioDeLink({ titulo, rotulo, endereco, children }: Props) {
  const [situacao, setSituacao] = useState<Situacao>(null);
  const [envia, copia] = [podeEnviar(), podeCopiar()];
  const enviando = useRef(false);
  const copiado = situacao === "copiado";

  async function mandarParaAConversa() {
    // O sistema recusa um segundo envio enquanto o primeiro está aberto, e isso não é falha.
    if (enviando.current) return;
    enviando.current = true;
    const enviou = await enviar(titulo, endereco);
    enviando.current = false;
    if (!enviou) setSituacao("nao enviou");
    else setSituacao((antes) => (antes === "copiado" ? antes : null));
  }

  async function porNaAreaDeCopia() {
    setSituacao((await copiar(endereco)) ? "copiado" : "nao copiou");
  }

  return (
    <>
      {situacao === null || copiado ? (
        children
      ) : (
        <CampoDeTexto
          rotulo={rotulo}
          value={endereco}
          readOnly
          selectTextOnFocus
          erro={
            situacao === "nao copiou"
              ? "O aparelho não deixou copiar. Selecione o link acima e copie."
              : "O envio não abriu. Copie o link e cole na conversa."
          }
        />
      )}
      <View style={estilos.botoes}>
        {copia && (
          <View aria-live="polite" style={estilos.botao}>
            <Botao
              tipo={envia ? "secundario" : "principal"}
              icone={copiado ? "certo" : undefined}
              aoTocar={() => void porNaAreaDeCopia()}
            >
              {copiado ? "Link copiado" : "Copiar link"}
            </Botao>
          </View>
        )}
        {envia && (
          <Botao
            icone="compartilhar"
            aoTocar={() => void mandarParaAConversa()}
            style={estilos.botao}
          >
            Enviar
          </Botao>
        )}
      </View>
    </>
  );
}

const estilos = StyleSheet.create({
  botoes: { flexDirection: "row", gap: 10 },
  botao: { flex: 1 },
});
