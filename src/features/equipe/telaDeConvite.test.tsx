import AsyncStorage from "@react-native-async-storage/async-storage";
import { render, screen, userEvent } from "@testing-library/react-native";
import {
  banco,
  conta,
  entrarCom,
  esperarAVolta,
  EU,
  guardarSessaoDe,
  OUTRA,
  rotas,
  valor,
} from "./equipeDeTeste";
import { TelaDeConvite } from "./TelaDeConvite";

jest.mock("@/infraestrutura/equipe/cliente", () => ({ bancoDe: (dono: string) => dono }));
jest.mock("@/infraestrutura/equipe/equipes", () => ({
  criarEquipes: (dono?: string) => jest.requireActual("./equipeDeTeste").simularEquipes(dono),
}));
jest.mock("@/infraestrutura/equipe/conta", () => jest.requireActual("./equipeDeTeste").conta);
jest.mock("expo-router", () => jest.requireActual("./equipeDeTeste").simularRotas());
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const CODIGO = "0123456789abcdef".repeat(4);
const VISTO = { convidou: "Rafa", equipe: "Leões", papel: "atleta" };
const GUARDADO = "prancheta:equipe:convite";
const usuario = userEvent.setup();
const tocar = (name: string) => usuario.press(screen.getByRole("button", { name }));

/** Abre com o que veio no endereço, com ou sem alguém já dentro. */
async function abrir(parametros: object, { dentro = false, visto = valor<object>(VISTO) } = {}) {
  entrarCom();
  rotas.parametros = parametros;
  banco.verConvite.mockResolvedValue(visto);
  if (!dentro) conta.lerConta.mockResolvedValue(valor(null));
  await render(<TelaDeConvite capa={null} />);
}
beforeEach(() => AsyncStorage.clear());

it("mostra quem chamou, guarda o código e o tira do endereço", async () => {
  await abrir({ "#": CODIGO });
  expect(screen.getByText("Rafa chamou você para Leões")).toBeOnTheScreen();
  expect(banco.verConvite).toHaveBeenCalledWith(CODIGO);
  expect(await AsyncStorage.getItem(GUARDADO)).toBe(CODIGO);
  expect(rotas.setParams.mock.calls[0][0]).toHaveProperty("#", undefined);
  await tocar("Entrar com o Google");
  expect(conta.entrarComGoogle).toHaveBeenCalledWith("/convite");
});

it("sem o nome de quem chamou, a frase não depende dele", async () => {
  await abrir({ "#": CODIGO }, { visto: valor({ ...VISTO, convidou: null }) });
  expect(screen.getByText("Chamaram você para Leões")).toBeOnTheScreen();
});

it("na volta do Google, o convite é o que ficou guardado", async () => {
  await AsyncStorage.setItem(GUARDADO, CODIGO);
  await abrir({ code: "do-google" }, { dentro: true });
  expect(conta.concluirEntrada).toHaveBeenCalledWith({ code: "do-google" });
  expect(banco.verConvite).toHaveBeenCalledWith(CODIGO);
  expect(
    screen.getByText("Você entra como atleta, com a conta dani@exemplo.test."),
  ).toBeOnTheScreen();
});

it("desistir no Google mostra o convite de novo, sem erro", async () => {
  await AsyncStorage.setItem(GUARDADO, CODIGO);
  await abrir({ error: "access_denied", "#": "error=access_denied" });
  expect(screen.getByText("Rafa chamou você para Leões")).toBeOnTheScreen();
  expect(screen.queryByText(/Não deu/)).toBeNull();
});

it.each(["atleta", "editor"])(
  "quem é chamado para %s lê esse papel antes de entrar",
  async (papel) => {
    await abrir({ "#": CODIGO }, { dentro: true, visto: valor({ ...VISTO, papel }) });
    expect(
      screen.getByText(`Você entra como ${papel}, com a conta dani@exemplo.test.`),
    ).toBeOnTheScreen();
  },
);

it("entrar na equipe esquece o código e abre a equipe nova", async () => {
  await abrir({ "#": CODIGO }, { dentro: true });
  expect(banco.aceitarConvite).not.toHaveBeenCalled();
  banco.aceitarConvite.mockResolvedValue(valor("leoes"));
  await tocar("Entrar na equipe");
  expect(banco.aceitarConvite).toHaveBeenCalledWith(CODIGO);
  expect(rotas.replace).toHaveBeenCalledWith("/equipe");
  expect(await AsyncStorage.getItem(GUARDADO)).toBeNull();
  expect(await AsyncStorage.getItem("prancheta:equipe:escolhida")).toBe("leoes");
});

it.each([
  [false, "Só dar uma olhada no app"],
  [true, "Agora não"],
])("deixar para lá também esquece o código (já dentro: %s)", async (dentro, nome) => {
  await abrir({ "#": CODIGO }, { dentro });
  await tocar(nome);
  expect(rotas.replace).toHaveBeenCalledWith("/");
  expect(await AsyncStorage.getItem(GUARDADO)).toBeNull();
  expect(banco.aceitarConvite).not.toHaveBeenCalled();
});

it.each([
  ["convite_vencido", "Este convite não vale mais"],
  ["convite_revogado", "Este convite não vale mais"],
  ["convite_invalido", "Este convite não abriu"],
])("%s: ao abrir e ao entrar, a tela diz e leva para Táticas", async (falha, titulo) => {
  await abrir({ "#": CODIGO }, { visto: { falha } as never });
  expect(screen.getByText(titulo)).toBeOnTheScreen();
  expect(screen.getByText(/Peça um link novo a alguém da equipe\.$/)).toBeOnTheScreen();
  await screen.unmount();
  await abrir({ "#": CODIGO }, { dentro: true });
  banco.aceitarConvite.mockResolvedValue({ falha });
  await tocar("Entrar na equipe");
  expect(screen.getByText(titulo)).toBeOnTheScreen();
  await tocar("Ir para Táticas");
  expect(rotas.replace).toHaveBeenCalledWith("/");
});

/** O banco recusa a sessão até ela sair do aparelho. */
function recusarSessao(pedido: jest.Mock, depois: object) {
  pedido.mockResolvedValue({ falha: "entre_de_novo" });
  conta.encerrarSessao.mockImplementation(async () => {
    pedido.mockResolvedValue(depois);
    conta.lerConta.mockResolvedValue(valor(null));
    return true;
  });
}

it("sessão recusada ao abrir: o convite aparece, com o Google e o código ainda guardado", async () => {
  entrarCom();
  await guardarSessaoDe(EU.pessoaId);
  rotas.parametros = { "#": CODIGO };
  recusarSessao(banco.verConvite, valor(VISTO));
  await render(<TelaDeConvite capa={null} />);
  expect(conta.encerrarSessao).toHaveBeenCalledWith(EU.pessoaId);
  expect(screen.getByText("Rafa chamou você para Leões")).toBeOnTheScreen();
  expect(screen.getByText("Entre de novo")).toBeOnTheScreen();
  expect(await AsyncStorage.getItem(GUARDADO)).toBe(CODIGO);
  await tocar("Entrar com o Google");
  expect(conta.entrarComGoogle).toHaveBeenCalledWith("/convite");
});

it("sessão recusada ao aceitar: mesma coisa", async () => {
  await abrir({ "#": CODIGO }, { dentro: true });
  recusarSessao(banco.aceitarConvite, valor("leoes"));
  await tocar("Entrar na equipe");
  expect(conta.encerrarSessao).toHaveBeenCalledTimes(1);
  expect(conta.encerrarSessao).toHaveBeenCalledWith(EU.pessoaId);
  expect(screen.getByText("Entre de novo")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Entrar com o Google" })).toBeOnTheScreen();
  expect(await AsyncStorage.getItem(GUARDADO)).toBe(CODIGO);
});

it("recusado mesmo sem sessão, o problema é nosso, e a pessoa não fica entrando à toa", async () => {
  await abrir({ "#": CODIGO }, { visto: { falha: "entre_de_novo" } as never });
  expect(screen.getByText("Não deu certo")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Entrar com o Google" })).toBeNull();
});

describe("outra aba trocou de conta", () => {
  const COM_A_OUTRA = "Você entra como atleta, com a conta cris@exemplo.test.";

  it("aceitar antes de a tela perceber não põe a conta nova: mostra-a, e só o toque seguinte aceita", async () => {
    await abrir({ "#": CODIGO }, { dentro: true });
    banco.aceitarConvite.mockResolvedValue(valor("leoes"));
    conta.lerConta.mockResolvedValue(valor(OUTRA));
    await tocar("Entrar na equipe");
    expect(banco.aceitarConvite).not.toHaveBeenCalled();
    expect(screen.getByText(COM_A_OUTRA)).toBeOnTheScreen();
    expect(await AsyncStorage.getItem(GUARDADO)).toBe(CODIGO);
    await tocar("Entrar na equipe");
    expect(banco.aceitarConvite).toHaveBeenCalledTimes(1);
  });

  it("e se ela só saiu, o Google aparece", async () => {
    await abrir({ "#": CODIGO }, { dentro: true });
    conta.lerConta.mockResolvedValue(valor(null));
    await tocar("Entrar na equipe");
    expect(banco.aceitarConvite).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Entrar com o Google" })).toBeOnTheScreen();
  });

  it("o que uma ouviu ao aceitar não fica na tela da outra", async () => {
    const voltarParaAFrente = esperarAVolta();
    await abrir({ "#": CODIGO }, { dentro: true });
    banco.aceitarConvite.mockResolvedValue({ falha: "equipe_cheia" });
    await tocar("Entrar na equipe");
    expect(screen.getByText("A equipe está cheia")).toBeOnTheScreen();
    conta.lerConta.mockResolvedValue(valor(OUTRA));
    await voltarParaAFrente();
    expect(screen.queryByText("A equipe está cheia")).toBeNull();
    expect(screen.getByText(COM_A_OUTRA)).toBeOnTheScreen();
  });

  it("recusa atrasada não tira a conta nova, nem ao abrir nem ao aceitar", async () => {
    entrarCom();
    await guardarSessaoDe(EU.pessoaId);
    rotas.parametros = { "#": CODIGO };
    conta.encerrarSessao.mockResolvedValue(false);
    banco.verConvite.mockResolvedValue(valor(VISTO));
    banco.verConvite.mockResolvedValueOnce({ falha: "entre_de_novo" });
    await render(<TelaDeConvite capa={null} />);
    expect(conta.encerrarSessao).toHaveBeenLastCalledWith(EU.pessoaId);
    banco.aceitarConvite.mockImplementation(async () => {
      conta.lerConta.mockResolvedValue(valor(OUTRA));
      return { falha: "entre_de_novo" };
    });
    await tocar("Entrar na equipe");
    expect(conta.encerrarSessao).toHaveBeenLastCalledWith(EU.pessoaId);
    expect(screen.getByText(COM_A_OUTRA)).toBeOnTheScreen();
    expect(screen.queryByText("Entre de novo")).toBeNull();
  });
});

it("dois toques em Entrar na equipe aceitam uma vez só", async () => {
  await abrir({ "#": CODIGO }, { dentro: true });
  banco.aceitarConvite.mockReturnValue(new Promise(() => {}));
  await tocar("Entrar na equipe");
  await tocar("Entrando…");
  expect(banco.aceitarConvite).toHaveBeenCalledTimes(1);
});

it("link cortado, ou sem código nenhum, nem pergunta ao servidor", async () => {
  await abrir({ "#": CODIGO.slice(3) });
  expect(screen.getByText("Este convite não abriu")).toBeOnTheScreen();
  await screen.unmount();
  await abrir({});
  expect(screen.getByText("Este convite não abriu")).toBeOnTheScreen();
  expect(banco.verConvite).not.toHaveBeenCalled();
});

it("equipe cheia diz o nome dela", async () => {
  await abrir({ "#": CODIGO }, { dentro: true });
  banco.aceitarConvite.mockResolvedValue({ falha: "equipe_cheia" });
  await tocar("Entrar na equipe");
  expect(screen.getByText("Leões já tem 50 pessoas. Avise quem mandou o link.")).toBeOnTheScreen();
});

it("sem internet dá para tentar de novo, com o convite ainda guardado", async () => {
  await abrir({ "#": CODIGO }, { visto: { falha: "sem_internet" } as never });
  expect(screen.getByText("Sem internet")).toBeOnTheScreen();
  expect(await AsyncStorage.getItem(GUARDADO)).toBe(CODIGO);
  banco.verConvite.mockResolvedValue(valor(VISTO));
  await tocar("Tentar de novo");
  expect(screen.getByText("Rafa chamou você para Leões")).toBeOnTheScreen();
});
