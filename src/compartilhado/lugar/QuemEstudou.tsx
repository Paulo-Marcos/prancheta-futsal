import { Pressable, StyleSheet, View } from "react-native";
import { Gaveta } from "@/compartilhado/controles/Gaveta";
import { Icone } from "@/compartilhado/controles/Icone";
import { Texto } from "@/compartilhado/controles/Texto";
import { cores } from "@/compartilhado/tema/tema";
import type { Membro } from "@/dominio/equipe/equipe";

/** As pessoas da equipe e quais já marcaram que estudaram esta tática. */
export type Turma = {
  /** Todas, técnico e editores também. */
  pessoas: readonly Membro[];
  estudaram: ReadonlySet<string>;
  /** Falso quando a última leitura não deu certo: o número de antes pode já estar errado. */
  emDia: boolean;
};

/** Só quem está na equipe conta: a marca de quem saiu não aparece. */
const contarQuantos = ({ pessoas, estudaram }: Turma) =>
  pessoas.filter(({ pessoaId }) => estudaram.has(pessoaId)).length;
const contar = (turma: Turma) => `${contarQuantos(turma)} de ${turma.pessoas.length}`;

/** Ao lado de "Já estudei", para quem cuida da equipe. */
export function BotaoDeQuemEstudou({ turma, aoTocar }: { turma: Turma; aoTocar: () => void }) {
  return (
    <Pressable
      role="button"
      onPress={aoTocar}
      style={({ pressed }) => [estilos.botao, pressed && estilos.pressionado]}
    >
      <View style={estilos.textos}>
        <Texto tamanho={13} peso={600} cor={cores.suave}>
          {turma.emDia ? "Estudaram" : "Quem"}
        </Texto>
        <Texto peso={700} cor={cores.azul}>
          {turma.emDia ? contar(turma) : "estudou"}
        </Texto>
      </View>
      <Icone nome="avanca" cor={cores.azul} tamanho={18} />
    </Pressable>
  );
}

/** Quem falta primeiro: é com quem dá para falar. */
export function FolhaDeQuemEstudou({ turma, aoFechar }: { turma: Turma; aoFechar: () => void }) {
  const { pessoas, estudaram, emDia } = turma;
  const emOrdem = [...pessoas].sort(
    (a, b) =>
      Number(estudaram.has(a.pessoaId)) - Number(estudaram.has(b.pessoaId)) ||
      a.nome.localeCompare(b.nome, "pt-BR"),
  );
  return (
    <Gaveta titulo="Quem estudou" comFechar aoFechar={aoFechar}>
      <Texto role="status" tamanho={16} peso={600}>
        {emDia
          ? `${contar(turma)} já ${contarQuantos(turma) === 1 ? "estudou" : "estudaram"}.`
          : "Não deu para atualizar. A lista é da última vez que a equipe abriu aqui."}
      </Texto>
      <View role="list">
        {emOrdem.map((pessoa) => (
          <Linha key={pessoa.pessoaId} pessoa={pessoa} estudou={estudaram.has(pessoa.pessoaId)} />
        ))}
      </View>
    </Gaveta>
  );
}

function Linha({ pessoa: { nome, posicao }, estudou }: { pessoa: Membro; estudou: boolean }) {
  return (
    <View role="listitem" style={estilos.linha}>
      <View aria-hidden style={estilos.disco}>
        {posicao ? (
          <Texto tamanho={14} peso={800} cor={cores.cartao}>
            {posicao}
          </Texto>
        ) : (
          <Icone nome="pessoa" cor={cores.cartao} tamanho={18} />
        )}
      </View>
      <Texto tamanho={16} peso={600} numberOfLines={1} style={estilos.textos}>
        {nome}
      </Texto>
      {estudou && <Icone nome="certo" cor={cores.ok} tamanho={16} espessura={3} />}
      <Texto tamanho={14} peso={estudou ? 700 : 600} cor={estudou ? cores.ok : cores.suave}>
        {estudou ? "Estudou" : "Falta"}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  botao: {
    flex: 1,
    minHeight: 48,
    paddingLeft: 12,
    paddingRight: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: cores.linha,
    backgroundColor: cores.cartao,
    flexDirection: "row",
    alignItems: "center",
  },
  pressionado: { opacity: 0.6 },
  textos: { flex: 1 },
  linha: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: cores.linha,
  },
  disco: {
    width: 32,
    height: 32,
    marginRight: 4,
    borderRadius: 16,
    backgroundColor: cores.marinho,
    alignItems: "center",
    justifyContent: "center",
  },
});
