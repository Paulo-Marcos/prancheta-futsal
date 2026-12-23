import AsyncStorage from "@react-native-async-storage/async-storage";
import { act } from "@testing-library/react-native";
import { AppState } from "react-native";
import type { Conta, Equipe, Membro } from "@/dominio/equipe/equipe";
import type { Papel } from "@/dominio/equipe/papeis";
import { apagarDaConta } from "@/infraestrutura/equipe/daConta";
import { apagarDaSessao } from "@/infraestrutura/equipe/oQueFicaNoAparelho";

/** Dublês do que fala com o servidor, e gente para pôr na equipe. */

/** Uma função por pedido ao banco. Quem testa diz o que cada uma responde. */
export const banco = {
  ler: jest.fn(),
  criar: jest.fn(),
  renomear: jest.fn(),
  contarOQueTem: jest.fn(),
  excluir: jest.fn(),
  excluirSozinho: jest.fn(),
  definirPosicao: jest.fn(),
  mudarPapel: jest.fn(),
  passarPosse: jest.fn(),
  remover: jest.fn(),
  convidar: jest.fn(),
  cancelarConvite: jest.fn(),
  contarConvites: jest.fn(),
  cancelarConvites: jest.fn(),
  verConvite: jest.fn(),
  aceitarConvite: jest.fn(),
  excluirConta: jest.fn(),
};
export const conta = {
  lerConta: jest.fn(),
  concluirEntrada: jest.fn(),
  entrarComGoogle: jest.fn(),
  sair: jest.fn(),
  encerrarSessao: jest.fn(),
};

/**
 * O `banco`, para quem estiver dentro ou só para `dono`. Como o cliente de verdade, que
 * `trocaDeConta.test.tsx` usa: se quem está dentro é outra pessoa, ou ninguém, o pedido nem sai.
 */
export function simularEquipes(dono?: string) {
  if (dono === undefined) return banco;
  const soDe =
    (pedir: jest.Mock) =>
    async (...dados: unknown[]) => {
      const dentro = await conta.lerConta();
      if ("falha" in dentro) return dentro;
      if (dentro.valor === null) return { falha: "entre_de_novo" };
      return dentro.valor.pessoaId === dono ? pedir(...dados) : { falha: "outra_conta" };
    };
  return Object.fromEntries(Object.entries(banco).map(([nome, pedir]) => [nome, soDe(pedir)]));
}

export const rotas = { parametros: {}, setParams: jest.fn(), replace: jest.fn(), push: jest.fn() };

/** O bastante do expo-router. Usado em `jest.mock`. */
export const simularRotas = () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { setParams: rotas.setParams, replace: rotas.replace, push: rotas.push },
  useLocalSearchParams: () => rotas.parametros,
  useCanGoBack: () => false,
  useFocusEffect: (efeito: () => void) => jest.requireActual("react").useEffect(efeito, [efeito]),
});

/** Prepara a volta do app para a frente, que relê a tela, e devolve quem a faz. */
export function esperarAVolta(): () => Promise<void> {
  const ouvir = jest.spyOn(AppState, "addEventListener");
  return () => act(async () => ouvir.mock.lastCall![1]("active"));
}

const SESSAO = "prancheta:equipe:sessao";
/** O que o pacote de login guarda no aparelho de alguém. */
export const guardarSessaoDe = (pessoaId: string) =>
  AsyncStorage.setItem(SESSAO, JSON.stringify({ user: { id: pessoaId } }));

/** Quem está dentro, ou ninguém: o que o login responde e a sessão que ele guarda no aparelho. */
export async function porDentro(quem: Conta | null) {
  conta.lerConta.mockResolvedValue(valor(quem));
  await (quem ? guardarSessaoDe(quem.pessoaId) : AsyncStorage.removeItem(SESSAO));
}

export const EU: Conta = { pessoaId: "eu", nome: "Dani Prado", email: "dani@exemplo.test" };
const membro = (pessoaId: string, nome: string, papel: Papel): Membro => ({
  pessoaId,
  nome,
  papel,
  posicao: null,
});

/** Quem entrou no lugar, em outra aba. */
export const OUTRA: Conta = { pessoaId: "outra", nome: "Cris Lima", email: "cris@exemplo.test" };

/** "Leões": quem usa o app com o papel pedido, mais Edi (editor) e Cris (atleta). */
export function montarEquipe(meuPapel: Papel, mudanca: Partial<Equipe> = {}): Equipe {
  const membros = [
    membro("eu", EU.nome, meuPapel),
    membro("edi", "Edi Souza", "editor"),
    membro("cris", "Cris Lima", "atleta"),
    ...(meuPapel === "dono" ? [] : [membro("rafa", "Rafa Dias", "dono")]),
  ];
  return { id: "leoes", nome: "Leões", meuPapel, membros, ...mudanca };
}

export const valor = <T>(este: T) => ({ valor: este });

/** Uma pessoa que já entrou, com estas equipes, e um servidor que aceita tudo. */
export async function entrarCom(...equipes: Equipe[]) {
  jest.clearAllMocks();
  rotas.parametros = {};
  for (const pedido of [...Object.values(banco), conta.sair]) {
    pedido.mockReset().mockResolvedValue(valor(null));
  }
  // Como a de verdade: tira do aparelho o que é da conta.
  conta.sair.mockImplementation(async (_dono, avisados) =>
    valor(await apagarDaConta(avisados).then(() => null)),
  );
  banco.ler.mockResolvedValue(valor(equipes));
  banco.contarConvites.mockResolvedValue(valor(0));
  banco.contarOQueTem.mockResolvedValue(valor({ taticas: 12, treinos: 8, pessoas: 3 }));
  conta.lerConta.mockReset();
  conta.encerrarSessao.mockReset().mockImplementation(() => apagarDaSessao().then(() => true));
  conta.concluirEntrada.mockReset().mockResolvedValue(null);
  conta.entrarComGoogle.mockReset().mockResolvedValue(null);
  await porDentro(EU);
}
