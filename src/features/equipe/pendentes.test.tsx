import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { criarTatica } from "@/dominio/tatica/criar";
import { guardarMinhas } from "@/infraestrutura/equipe/lugar";
import { guardarRascunho } from "@/infraestrutura/equipe/rascunhos";
import {
  banco,
  conta,
  entrarCom,
  EU,
  guardarSessaoDe,
  montarEquipe,
  OUTRA,
  rotas,
  valor,
} from "./equipeDeTeste";
import { criarLeituraDoConvite } from "./lerConvite";
import { TelaDeEquipe } from "./TelaDeEquipe";

/** O que a pessoa fez e a equipe ainda não viu, quando ela sai; e para onde ela vai quando chega. */

jest.mock("@/infraestrutura/equipe/cliente", () => ({ bancoDe: (dono: string) => dono }));
jest.mock("@/infraestrutura/equipe/equipes", () => ({
  criarEquipes: (dono?: string) => jest.requireActual("./equipeDeTeste").simularEquipes(dono),
}));
jest.mock("@/infraestrutura/equipe/conta", () => jest.requireActual("./equipeDeTeste").conta);
jest.mock("expo-router", () => jest.requireActual("./equipeDeTeste").simularRotas());
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.useFakeTimers();
const usuario = userEvent.setup();

const TATICA = criarTatica({ id: "a1", nome: "Do ônibus", tipo: "Rotação", formacao: "3-1" });
const AVISO = /^Você mudou Do ônibus, e a equipe ainda não viu\. Se sair agora/;
async function tocar(name: string | RegExp) {
  await act(async () => jest.advanceTimersByTime(500));
  await usuario.press(screen.getByRole("button", { name }));
}
const comComeco = async (comeco: string) =>
  (await AsyncStorage.getAllKeys()).filter((chave) => chave.startsWith(comeco));
const QUEM_CAIU = "prancheta:equipe:quem-caiu";
const rascunhos = () => comComeco("prancheta:equipe:rascunho:");

async function abrirComPendente() {
  const equipe = montarEquipe("editor");
  entrarCom(equipe);
  await guardarSessaoDe(EU.pessoaId);
  await guardarMinhas({ pessoaId: EU.pessoaId, equipes: [equipe] });
  await guardarRascunho(
    { equipeId: "leoes", pessoaId: EU.pessoaId },
    {
      tipo: "tatica",
      registro: TATICA,
      revisao: null,
      pronto: true,
    },
  );
  await render(<TelaDeEquipe />);
}

beforeEach(() => AsyncStorage.clear());

it("sair da conta com mudança pendente pergunta antes, e voltar não perde nada", async () => {
  await abrirComPendente();
  await tocar("Sua conta");
  await tocar("Sair da conta");
  expect(conta.sair).not.toHaveBeenCalled();
  expect(screen.getByText(AVISO)).toBeOnTheScreen();
  await tocar("Voltar");
  expect(await rascunhos()).toHaveLength(1);

  await tocar("Sair da conta");
  conta.lerConta.mockResolvedValue(valor(null));
  await tocar("Sair mesmo assim");
  expect(await comComeco("prancheta:equipe:")).toEqual([]);
  expect(await comComeco("prancheta:tatica:")).toEqual([]);
});

it("sair da conta com “Já estudei” por enviar avisa, e só apaga o dela", async () => {
  await abrirComPendente();
  await screen.unmount();
  await AsyncStorage.removeItem((await rascunhos())[0]!);
  const estudo = (pessoa: string) => `prancheta:equipe:estudo:leoes:${pessoa}:a1`;
  await AsyncStorage.setItem(estudo(EU.pessoaId), "sim");
  await AsyncStorage.setItem(estudo(OUTRA.pessoaId), "sim");
  await render(<TelaDeEquipe />);
  await tocar("Sua conta");
  await tocar("Sair da conta");
  expect(conta.sair).not.toHaveBeenCalled();
  expect(
    screen.getByText(/^O “Já estudei” de uma tática ainda não chegou à equipe\. Se sair agora/),
  ).toBeOnTheScreen();
  conta.lerConta.mockResolvedValue(valor(null));
  await tocar("Sair mesmo assim");
  expect(await comComeco("prancheta:equipe:")).toEqual([estudo(OUTRA.pessoaId)]);
});

it("sair da equipe avisa do que se perde, e depois tira tudo dela do aparelho", async () => {
  await abrirComPendente();
  await tocar("Sua conta");
  await tocar("Sair de Leões");
  expect(screen.getByText(AVISO)).toBeOnTheScreen();
  banco.ler.mockResolvedValue(valor([]));
  await tocar("Sair da equipe");
  expect(banco.remover).toHaveBeenCalledWith("leoes", EU.pessoaId);
  expect(await rascunhos()).toEqual([]);
  expect(await comComeco("prancheta:equipe:saida")).toEqual([]);
});

it("se o servidor não deixou sair, nada do aparelho se apaga", async () => {
  await abrirComPendente();
  await tocar("Sua conta");
  await tocar("Sair de Leões");
  banco.remover.mockResolvedValue({ falha: "sem_internet" });
  await tocar("Sair da equipe");
  expect(await rascunhos()).toHaveLength(1);
});

it("excluir a conta também avisa", async () => {
  await abrirComPendente();
  await tocar("Sua conta");
  await tocar("Excluir minha conta");
  expect(screen.getByText(AVISO)).toBeOnTheScreen();
});

it("a entrada que venceu não leva o que a equipe não viu: espera a pessoa entrar", async () => {
  await abrirComPendente();
  await screen.unmount();
  // Como o login faz sozinho: tira a sessão que não se renova mais, e a equipe escolhida junto.
  await AsyncStorage.multiRemove(["prancheta:equipe:sessao", "prancheta:equipe:escolhida"]);
  conta.encerrarSessao.mockResolvedValue(true);
  conta.lerConta.mockResolvedValue(valor(null));
  await render(<TelaDeEquipe />);
  await act(async () => jest.advanceTimersByTime(500));
  expect(await rascunhos()).toHaveLength(1);
  expect(JSON.parse((await AsyncStorage.getItem(QUEM_CAIU))!).pessoaId).toBe(EU.pessoaId);
  expect(await comComeco("prancheta:equipe:minhas")).toEqual([]);
});

it("recusa atrasada, com outra pessoa já dentro, não tira nada dela nem dá a ela o que não é dela", async () => {
  await abrirComPendente();
  await guardarSessaoDe(OUTRA.pessoaId);
  conta.encerrarSessao.mockResolvedValue(false);
  banco.ler.mockResolvedValueOnce({ falha: "entre_de_novo" });
  await screen.unmount();
  conta.lerConta.mockResolvedValueOnce(valor(EU)).mockResolvedValue(valor(OUTRA));
  banco.ler.mockResolvedValue(valor([]));
  await render(<TelaDeEquipe />);
  await act(async () => jest.advanceTimersByTime(500));
  expect(await comComeco(QUEM_CAIU)).toEqual([]);
  expect(await comComeco("prancheta:equipe:sessao")).toHaveLength(1);
  // O que a primeira fez passou para o celular: não sobe em nome de quem entrou.
  expect(await rascunhos()).toEqual([]);
  expect(await comComeco("prancheta:tatica:")).toEqual(["prancheta:tatica:a1"]);
});

it("o banco recusou a sessão no meio de um pedido: o que a equipe não viu espera a pessoa entrar", async () => {
  await abrirComPendente();
  await tocar("Sua conta");
  await tocar("Sair de Leões");
  banco.remover.mockResolvedValue({ falha: "entre_de_novo" });
  conta.lerConta.mockResolvedValue(valor(null));
  await tocar("Sair da equipe");
  await act(async () => jest.advanceTimersByTime(500));
  expect(await rascunhos()).toHaveLength(1);
  expect(await comComeco("prancheta:equipe:quem-caiu")).toHaveLength(1);
});

it("abrir um convite com a sessão recusada também não perde o que a equipe não viu", async () => {
  await abrirComPendente();
  banco.verConvite.mockResolvedValueOnce({ falha: "entre_de_novo" });
  banco.verConvite.mockResolvedValue(valor({ equipe: "Azul", convidou: "Rafa", papel: "atleta" }));
  await criarLeituraDoConvite({ "#": "a".repeat(64) })();
  expect(conta.encerrarSessao).toHaveBeenCalled();
  expect(await rascunhos()).toHaveLength(1);
  expect(await comComeco("prancheta:equipe:quem-caiu")).toHaveLength(1);
});

describe("quem cria uma equipe passa a estar nela", () => {
  async function criar() {
    entrarCom();
    await AsyncStorage.setItem("prancheta:equipe:no-celular", "sim");
    banco.criar.mockResolvedValue(valor("leoes"));
    await render(<TelaDeEquipe />);
    banco.ler.mockResolvedValue(valor([montarEquipe("dono")]));
    await fireEvent.changeText(screen.getByLabelText("Nome da equipe"), "Leões");
    await tocar("Criar equipe");
    await act(async () => jest.advanceTimersByTime(500));
  }

  it("com tática no celular, vai escolher o que levar", async () => {
    await AsyncStorage.setItem("prancheta:tatica:a1", JSON.stringify(TATICA));
    await criar();
    expect(rotas.push).toHaveBeenCalledWith({ pathname: "/levar", params: { equipe: "leoes" } });
    expect(await comComeco("prancheta:equipe:no-celular")).toEqual([]);
    expect(await AsyncStorage.getItem("prancheta:equipe:escolhida")).toBe("leoes");
  });

  it("sem nada para levar, fica com a equipe nova", async () => {
    await criar();
    expect(rotas.push).not.toHaveBeenCalled();
    expect(screen.getByText("Quem está aqui")).toBeOnTheScreen();
  });
});

it("quem pediu outra equipe na lista chega com a folha de criar aberta, uma vez só", async () => {
  entrarCom(montarEquipe("dono"));
  rotas.parametros = { criar: "1" };
  await render(<TelaDeEquipe />);
  await act(async () => jest.advanceTimersByTime(500));
  expect(screen.getByLabelText("Nome da equipe")).toBeOnTheScreen();
  expect(rotas.setParams).toHaveBeenCalledWith({ criar: undefined });
});
