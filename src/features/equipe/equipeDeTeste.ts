import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Conta, Equipe, Membro } from "@/dominio/equipe/equipe";
import type { Papel } from "@/dominio/equipe/papeis";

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
export const rotas = { parametros: {}, setParams: jest.fn(), replace: jest.fn() };

/** O bastante do expo-router. Usado em `jest.mock`. */
export const simularRotas = () => ({
  Link: ({ children }: { children: unknown }) => children,
  router: { setParams: rotas.setParams, replace: rotas.replace },
  useLocalSearchParams: () => rotas.parametros,
  useCanGoBack: () => false,
  useFocusEffect: (efeito: () => void) => jest.requireActual("react").useEffect(efeito, [efeito]),
});

/** O que o pacote de login guarda no aparelho de alguém. */
export const guardarSessaoDe = (pessoaId: string) =>
  AsyncStorage.setItem("prancheta:equipe:sessao", JSON.stringify({ user: { id: pessoaId } }));

export const EU: Conta = { pessoaId: "eu", nome: "Dani Prado", email: "dani@exemplo.test" };
const membro = (pessoaId: string, nome: string, papel: Papel): Membro => ({
  pessoaId,
  nome,
  papel,
  posicao: null,
});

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
export function entrarCom(...equipes: Equipe[]) {
  jest.clearAllMocks();
  rotas.parametros = {};
  for (const pedido of [...Object.values(banco), conta.sair, conta.encerrarSessao]) {
    pedido.mockReset().mockResolvedValue(valor(null));
  }
  banco.ler.mockResolvedValue(valor(equipes));
  banco.contarConvites.mockResolvedValue(valor(0));
  banco.contarOQueTem.mockResolvedValue(valor({ taticas: 12, treinos: 8, pessoas: 3 }));
  conta.lerConta.mockReset().mockResolvedValue(valor(EU));
  conta.concluirEntrada.mockReset().mockResolvedValue(null);
  conta.entrarComGoogle.mockReset().mockResolvedValue(null);
}
