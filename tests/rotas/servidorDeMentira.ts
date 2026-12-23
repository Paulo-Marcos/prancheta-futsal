import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Equipe } from "@/dominio/equipe/equipe";
import type { Falha } from "@/dominio/equipe/falhas";
import type { Papel } from "@/dominio/equipe/papeis";
import { criarTatica } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import type { Treino } from "@/dominio/treino/treino";
import { apagarDaSessao, lerDonoDaSessao } from "@/infraestrutura/equipe/oQueFicaNoAparelho";
import type { Copia, Linha } from "@/infraestrutura/equipe/copia";
import { ligarServidor } from "@/infraestrutura/equipe/ligacao";
import type { Servidor } from "@/infraestrutura/equipe/servidor";

/**
 * Uma equipe para as telas, sem banco: responde o que o teste mandar. As regras do banco de verdade, com
 * estas mesmas camadas, se provam em tests/equipe.
 */
export const EQUIPE = "leoes";
const PESSOAS = ["Dani", "Edi", "Ale"];

export const montarTatica = (id: string, nome: string): Tatica =>
  criarTatica({ id, nome, tipo: "Rotação", formacao: "3-1" });

let revisoes = 0;
const linha = (documento: Tatica | Treino): Linha => ({
  id: documento.id,
  documento,
  revisao: `r${++revisoes}`,
  mudouEm: "2026-12-21T15:00:00.000Z",
  mudouPor: "Dani",
});

export function montarServidor(meuPapel: Papel) {
  const equipe: Equipe = {
    id: EQUIPE,
    nome: "Leões",
    meuPapel,
    membros: PESSOAS.map((nome) => ({
      pessoaId: nome,
      nome,
      papel: nome === "Dani" ? "dono" : nome === "Edi" ? "editor" : "atleta",
      posicao: null,
    })),
  };
  const eu = meuPapel === "dono" ? "Dani" : meuPapel === "editor" ? "Edi" : "Ale";
  const estado = {
    equipes: [equipe] as Equipe[],
    copia: { taticas: [], treinos: [], estudos: [] } as Copia,
    /** Por que o próximo pedido, de qualquer tipo, não dá certo. */
    falha: null as Falha | null,
    /** Só o de gravar. */
    recusa: null as Falha | null,
    gravadas: [] as { documento: Tatica | Treino; revisao: string | null }[],
  };
  /** Quem está dentro é quem a sessão do aparelho diz, como no login de verdade. */
  const porDentro = (quem: string) =>
    AsyncStorage.setItem("prancheta:equipe:sessao", JSON.stringify({ user: { id: quem } }));
  const responder = async <T>(fazer: () => T) =>
    estado.falha ? { falha: estado.falha } : { valor: fazer() };
  const gravar = async (de: string, documento: Tatica | Treino, revisao: string | null) => {
    if (de !== (await lerDonoDaSessao())) return { falha: "outra_conta" as const };
    if (estado.falha ?? estado.recusa) return { falha: (estado.falha ?? estado.recusa)! };
    estado.gravadas.push({ documento, revisao });
    const nova = linha(documento);
    if ("roteiro" in documento) {
      estado.copia.treinos = [nova, ...estado.copia.treinos.filter(({ id }) => id !== nova.id)];
    } else {
      const antes = estado.copia.taticas.find(({ id }) => id === nova.id);
      estado.copia.taticas = [
        { ...nova, arquivada: antes?.arquivada ?? false },
        ...estado.copia.taticas.filter(({ id }) => id !== nova.id),
      ];
    }
    return { valor: nova.revisao };
  };
  const servidor: Servidor = {
    async lerConta() {
      const dono = await lerDonoDaSessao();
      return { valor: dono === null ? null : { pessoaId: dono, nome: dono, email: "" } };
    },
    encerrarSessao: async () => {
      await apagarDaSessao();
      return true;
    },
    equipes: { ler: () => responder(() => estado.equipes) },
    conteudoDe: (pessoaId) => ({
      ler: () => responder(() => structuredClone(estado.copia)),
      gravarTatica: (_, tatica, revisao) => gravar(pessoaId, tatica, revisao),
      gravarTreino: (_, treino, revisao) => gravar(pessoaId, treino, revisao),
      arquivar: () => responder(() => null),
      apagarTatica: () => responder(() => null),
      marcarEstudo: () => responder(() => null),
    }),
  };
  ligarServidor(async () => servidor);
  return {
    estado,
    servidor,
    por(...documentos: (Tatica | Treino)[]) {
      for (const documento of documentos) {
        if ("roteiro" in documento) estado.copia.treinos.push(linha(documento));
        else estado.copia.taticas.push({ ...linha(documento), arquivada: false });
      }
    },
    /** Como quem já abriu a equipe neste celular alguma vez. */
    async entrar() {
      await porDentro(eu);
      await AsyncStorage.setItem(
        "prancheta:equipe:minhas",
        JSON.stringify({ pessoaId: eu, equipes: estado.equipes }),
      );
    },
    porDentro,
  };
}
