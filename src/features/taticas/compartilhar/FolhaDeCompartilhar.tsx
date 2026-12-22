import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alerta } from "@/compartilhado/controles/Alerta";
import { Botao } from "@/compartilhado/controles/Botao";
import { CampoDeTexto } from "@/compartilhado/controles/CampoDeTexto";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Texto } from "@/compartilhado/controles/Texto";
import { Miniatura } from "@/compartilhado/quadra/Miniatura";
import { cores } from "@/compartilhado/tema/tema";
import { escreverLink } from "@/dominio/link/link";
import type { Tatica } from "@/dominio/tatica/tatica";
import {
  copiar,
  enderecoCompleto,
  enviar,
  podeCopiar,
  podeEnviar,
} from "@/infraestrutura/aparelho/compartilhar";

type Props = { tatica: Tatica; aoFechar: () => void };

/** A tática que vai, o que quem recebe consegue fazer com ela e as duas maneiras de mandar. */
export function FolhaDeCompartilhar({ tatica, aoFechar }: Props) {
  const [endereco] = useState(() => montarEndereco(tatica));
  return (
    <Gaveta titulo="Compartilhar" comFechar aoFechar={aoFechar}>
      <Resumo tatica={tatica} />
      {endereco === null ? (
        <Alerta
          titulo="Esta tática não cabe num link"
          texto="Encurte os textos ou deixe menos variantes e tente de novo."
        />
      ) : (
        <Envio nome={tatica.nome} endereco={endereco} />
      )}
    </Gaveta>
  );
}

function montarEndereco(tatica: Tatica): string | null {
  try {
    return enderecoCompleto(escreverLink(tatica));
  } catch {
    return null;
  }
}

type Situacao = "copiado" | "nao copiou" | "nao enviou" | null;

function Envio({ nome, endereco }: { nome: string; endereco: string }) {
  const [situacao, setSituacao] = useState<Situacao>(null);
  const [envia, copia] = [podeEnviar(), podeCopiar()];
  const enviando = useRef(false);
  const copiado = situacao === "copiado";

  async function mandarParaAConversa() {
    // O sistema recusa um segundo envio enquanto o primeiro está aberto, e isso não é falha.
    if (enviando.current) return;
    enviando.current = true;
    const enviou = await enviar(nome, endereco);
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
        <Texto tamanho={16} style={estilos.explicacao}>
          Quem abrir o link vê a tática e pode guardar uma cópia. Se você mudar a sua depois, envie
          de novo.
        </Texto>
      ) : (
        <CampoDeTexto
          rotulo="Link da tática"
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

function Resumo({ tatica: { nome, capa, variantes } }: { tatica: Tatica }) {
  const passos = contar(variantes[0].desenho.passos.length, "passo");
  return (
    <View style={estilos.resumo}>
      <View style={estilos.miniatura}>
        <Miniatura desenho={variantes[0].desenho} {...capa} />
      </View>
      <View style={estilos.textos}>
        <Texto tamanho={17} peso={700} numberOfLines={2} style={estilos.nome}>
          {nome}
        </Texto>
        <Texto tamanho={14} cor={cores.suave}>
          {variantes.length > 1 ? `${contar(variantes.length, "variante")}, ${passos}` : passos}
        </Texto>
      </View>
    </View>
  );
}

function contar(quantos: number, nome: string): string {
  return `${quantos} ${quantos === 1 ? nome : `${nome}s`}`;
}

const estilos = StyleSheet.create({
  resumo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 8,
    borderRadius: 16,
    backgroundColor: cores.fundo,
  },
  miniatura: { width: 92, height: 88, borderRadius: 10, overflow: "hidden" },
  textos: { flex: 1 },
  nome: { lineHeight: 21.2 },
  explicacao: { lineHeight: 23.2 },
  botoes: { flexDirection: "row", gap: 10 },
  botao: { flex: 1 },
});
