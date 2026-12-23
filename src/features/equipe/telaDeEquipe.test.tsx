import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { CODIGOS_DO_BANCO } from "@/dominio/equipe/falhas";
import {
  banco,
  conta,
  entrarCom,
  esperarAVolta,
  EU,
  guardarSessaoDe,
  montarEquipe,
  OUTRA,
  rotas,
  valor,
} from "./equipeDeTeste";
import { dizerOQueSeApaga, FRASES } from "./frases";
import { TelaDeEquipe } from "./TelaDeEquipe";

jest.mock("@/infraestrutura/equipe/cliente", () => ({ bancoDe: (dono: string) => dono }));
jest.mock("@/infraestrutura/equipe/equipes", () => ({
  criarEquipes: (dono?: string) => jest.requireActual("./equipeDeTeste").simularEquipes(dono),
}));
jest.mock("@/infraestrutura/equipe/conta", () => jest.requireActual("./equipeDeTeste").conta);
jest.mock("expo-router", () => jest.requireActual("./equipeDeTeste").simularRotas());
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const botao = (name: string | RegExp) => screen.getByRole("button", { name });
const temBotao = (name: string | RegExp) => screen.queryByRole("button", { name }) !== null;
jest.useFakeTimers();
const usuario = userEvent.setup();
const temGrupo = (nome: string) => screen.queryByLabelText(nome) !== null;
/** Cada etapa de uma folha só ouve o toque depois do eco do anterior. */
async function tocar(name: string | RegExp, role: "button" | "radio" = "button") {
  await act(async () => jest.advanceTimersByTime(500));
  await usuario.press(screen.getByRole(role, { name }));
}
/** Só quem usa o app na equipe. */
function sozinho() {
  const equipe = montarEquipe("dono");
  return { ...equipe, membros: equipe.membros.slice(0, 1) };
}
const DICA = /^Toque em quem vai ficar no seu lugar/;
async function abrir(...equipes: Parameters<typeof entrarCom>) {
  entrarCom(...equipes);
  await render(<TelaDeEquipe />);
}
beforeEach(() => AsyncStorage.clear());

describe("antes de entrar", () => {
  beforeEach(() => {
    entrarCom();
    conta.lerConta.mockResolvedValue(valor(null));
  });

  it("diz para que serve, o que guarda, e leva ao Google de volta para cá", async () => {
    await render(<TelaDeEquipe />);
    expect(screen.getByText("Todo mundo vendo a mesma tática")).toBeOnTheScreen();
    expect(screen.getByText(/Guardamos só seu nome, foto e e-mail/)).toBeOnTheScreen();
    await usuario.press(botao("Entrar com o Google"));
    expect(conta.entrarComGoogle).toHaveBeenCalledWith("/equipe");
  });

  it("na volta termina a entrada uma vez só e tira o código do endereço", async () => {
    rotas.parametros = { code: "do-google" };
    await render(<TelaDeEquipe />);
    expect(conta.concluirEntrada).toHaveBeenCalledTimes(1);
    expect(conta.concluirEntrada).toHaveBeenCalledWith({ code: "do-google" });
    expect(rotas.setParams.mock.calls[0][0]).toMatchObject({ code: undefined, "#": undefined });
  });

  it("a marca de qual ida é a volta vai ao login e também sai do endereço", async () => {
    rotas.parametros = { code: "do-google", sb_flow_id: "esta-ida" };
    await render(<TelaDeEquipe />);
    expect(conta.concluirEntrada).toHaveBeenCalledWith({
      code: "do-google",
      sb_flow_id: "esta-ida",
    });
    expect(rotas.setParams.mock.calls[0][0]).toHaveProperty("sb_flow_id", undefined);
  });

  it.each(["code", "error"])("%s repetido no endereço não trava a tela", async (nome) => {
    // Como o expo-router faz: a lista é outra a cada leitura.
    rotas.parametros = {
      get [nome]() {
        return ["primeiro", "segundo"];
      },
    };
    await render(<TelaDeEquipe />);
    expect(conta.concluirEntrada).toHaveBeenCalledWith(
      expect.objectContaining({ [nome]: "primeiro" }),
    );
    expect(temBotao("Entrar com o Google")).toBe(true);
  });

  it("entrada que falhou diz, e o botão continua ali", async () => {
    conta.concluirEntrada.mockResolvedValue("defeito");
    await render(<TelaDeEquipe />);
    expect(screen.getByText("Não deu para entrar")).toBeOnTheScreen();
    expect(temBotao("Entrar com o Google")).toBe(true);
  });

  it("dois toques no Google abrem um só, e depois de voltar o botão serve de novo", async () => {
    let voltar!: (falha: null) => void;
    conta.entrarComGoogle.mockReturnValueOnce(new Promise((pronto) => (voltar = pronto)));
    await render(<TelaDeEquipe />);
    await fireEvent.press(botao("Entrar com o Google"));
    await fireEvent.press(botao("Abrindo o Google…"));
    expect(conta.entrarComGoogle).toHaveBeenCalledTimes(1);
    await act(async () => voltar(null));
    await fireEvent.press(botao("Entrar com o Google"));
    expect(conta.entrarComGoogle).toHaveBeenCalledTimes(2);
  });
});

describe("sem equipe", () => {
  it("cria com o nome limpo, e pede um nome a quem não escreveu", async () => {
    await abrir();
    expect(screen.getByText("Oi, Dani")).toBeOnTheScreen();
    await usuario.press(botao("Criar equipe"));
    expect(screen.getByText("Escreva o nome da equipe.")).toBeOnTheScreen();
    expect(banco.criar).not.toHaveBeenCalled();

    banco.criar.mockResolvedValue(valor("leoes"));
    banco.ler.mockResolvedValue(valor([montarEquipe("dono")]));
    await fireEvent.changeText(screen.getByLabelText(/^Nome da equipe/), "  Leões   da Vila ");
    await usuario.press(botao("Criar equipe"));
    expect(banco.criar).toHaveBeenCalledWith("Leões da Vila");
    expect(screen.getByText("Quem está aqui")).toBeOnTheScreen();
  });

  it("dois toques em Criar equipe criam uma só", async () => {
    await abrir();
    let responder!: (id: object) => void;
    banco.criar.mockReturnValueOnce(new Promise((pronto) => (responder = pronto)));
    await fireEvent.changeText(screen.getByLabelText("Nome da equipe"), "Leões");
    const criar = botao("Criar equipe");
    await act(async () => {
      criar.props.onClick?.();
      criar.props.onClick?.();
    });
    await fireEvent.press(criar);
    await fireEvent.press(botao("Criando…"));
    expect(banco.criar).toHaveBeenCalledTimes(1);
    await act(async () => responder({ falha: "sem_internet" }));
    await fireEvent.press(botao("Criar equipe"));
    expect(banco.criar).toHaveBeenCalledTimes(2);
  });

  it("com a rede ruim, o botão volta junto com o aviso, sem esperar a releitura", async () => {
    await abrir();
    banco.criar.mockResolvedValue({ falha: "sem_internet" });
    banco.ler.mockReturnValue(new Promise(() => {}));
    await fireEvent.changeText(screen.getByLabelText("Nome da equipe"), "Leões");
    await fireEvent.press(botao("Criar equipe"));
    expect(screen.getByText("Sem internet")).toBeOnTheScreen();
    expect(temBotao("Criar equipe")).toBe(true);
  });

  it("sessão recusada ao criar sai do aparelho, e a tela volta a oferecer o Google", async () => {
    await abrir();
    banco.criar.mockResolvedValue({ falha: "entre_de_novo" });
    conta.encerrarSessao.mockImplementation(async () => {
      conta.lerConta.mockResolvedValue(valor(null));
      return true;
    });
    await fireEvent.changeText(screen.getByLabelText("Nome da equipe"), "Leões");
    await fireEvent.press(botao("Criar equipe"));
    expect(conta.encerrarSessao).toHaveBeenCalledTimes(1);
    expect(conta.encerrarSessao).toHaveBeenCalledWith(EU.pessoaId);
    expect(screen.getByText("Entre de novo")).toBeOnTheScreen();
    expect(temBotao("Entrar com o Google")).toBe(true);
    expect(screen.queryByText("Oi, Dani")).toBeNull();
  });

  it("quem já tem 10 equipes ouve o que fazer", async () => {
    await abrir();
    banco.criar.mockResolvedValue({ falha: "limite_atingido" });
    await fireEvent.changeText(screen.getByLabelText("Nome da equipe"), "Mais uma");
    await usuario.press(botao("Criar equipe"));
    expect(screen.getByText("Você já tem 10 equipes")).toBeOnTheScreen();
  });
});

describe("o que cada papel vê", () => {
  it("Técnico convida, abre qualquer pessoa e muda o nome", async () => {
    await abrir(montarEquipe("dono"));
    expect(temBotao("Convidar")).toBe(true);
    await tocar(/^Cris Lima/);
    expect(temGrupo("Na equipe, é")).toBe(true);
    expect(temBotao("Passar a posse")).toBe(true);
    expect(temBotao("Remover")).toBe(true);
    await tocar("Fechar");
    await tocar(/Trocar$/);
    expect(temBotao(/^Mudar o nome/)).toBe(true);
  });

  it("Técnico, em si, só escolhe a posição", async () => {
    await abrir(montarEquipe("dono"));
    await tocar(/^Dani Prado \(você\)/);
    expect(temGrupo("Posição")).toBe(true);
    expect(temGrupo("Na equipe, é")).toBe(false);
    expect(temBotao("Remover")).toBe(false);
    expect(temBotao("Passar a posse")).toBe(false);
  });

  it("editor convida só atleta e dá posição, sem mudar papel, remover nem renomear", async () => {
    await abrir(montarEquipe("editor"));
    await tocar(/^Cris Lima/);
    expect(temGrupo("Posição")).toBe(true);
    expect(temGrupo("Na equipe, é")).toBe(false);
    expect(temBotao("Remover")).toBe(false);
    await tocar("Fechar");
    await tocar("Convidar");
    expect(screen.queryByRole("radio", { name: /^Editor/ })).toBeNull();
    await tocar("Fechar");
    await tocar(/Trocar$/);
    expect(temBotao(/^Mudar o nome/)).toBe(false);
  });

  it("atleta vê a lista e nada que não possa fazer", async () => {
    await abrir(montarEquipe("atleta"));
    expect(screen.getByText("Rafa Dias")).toBeOnTheScreen();
    expect(screen.getAllByText("Sem posição")).toHaveLength(4);
    expect(screen.queryByText("–", { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText("4 de 50")).toBeOnTheScreen();
    expect(temBotao("Convidar")).toBe(false);
    expect(temBotao(/Lima|Souza|Dias|Prado/)).toBe(false);
    expect(temBotao("Sua conta")).toBe(true);
  });
});

describe("mudar alguém", () => {
  it("a posição e o papel vão no toque, e a tela mostra o que o banco guardou", async () => {
    await abrir(montarEquipe("dono"));
    await tocar(/^Cris Lima/);
    await tocar("Goleiro", "radio");
    expect(banco.definirPosicao).toHaveBeenCalledWith("leoes", "cris", "G");
    await tocar(/^Editor/, "radio");
    expect(banco.mudarPapel).toHaveBeenCalledWith("leoes", "cris", "editor");
    // O banco de mentira não mudou nada: a escolha volta ao que é.
    expect(screen.getByRole("radio", { name: /^Atleta/ })).toBeChecked();
  });

  it("rebaixar avisa dos links que caíram", async () => {
    await abrir(montarEquipe("dono"));
    await tocar(/^Edi Souza/);
    await tocar(/^Atleta/, "radio");
    expect(screen.getByText(/Os links que essa pessoa criou/)).toBeOnTheScreen();
  });

  it.each([
    ["Remover", "remover", /links de convite são cancelados/],
    ["Passar a posse", "passarPosse", /Os links que chamam editor deixam de valer/],
  ] as const)("%s só acontece depois de confirmar", async (nome, pedido, aviso) => {
    await abrir(montarEquipe("dono"));
    await tocar(/^Cris Lima/);
    await tocar(nome);
    expect(screen.getByText(aviso)).toBeOnTheScreen();
    // O segundo toque de um toque duplo cai no botão que apareceu no lugar do primeiro.
    await usuario.press(botao(nome));
    expect(banco[pedido]).not.toHaveBeenCalled();
    await tocar("Voltar");
    await tocar(nome);
    await tocar(nome);
    expect(banco[pedido]).toHaveBeenCalledTimes(1);
    expect(banco[pedido]).toHaveBeenCalledWith("leoes", "cris");
    expect(screen.queryByText(aviso)).toBeNull();
  });

  it("quem receberia a posse já tem 10 equipes: a tela não diz que é você", async () => {
    await abrir(montarEquipe("dono"));
    banco.passarPosse.mockResolvedValue({ falha: "limite_atingido" });
    await tocar(/^Cris Lima/);
    await tocar("Passar a posse");
    await tocar("Passar a posse");
    expect(screen.getByText("Essa pessoa já tem 10 equipes")).toBeOnTheScreen();
    expect(screen.queryByText(FRASES.limite_atingido.titulo)).toBeNull();
  });

  it.each([...CODIGOS_DO_BANCO, "sem_internet", "nada_mudou", "defeito"] as const)(
    "recusa %s vira frase na tela, e a lista é relida",
    async (falha) => {
      await abrir(montarEquipe("dono"));
      banco.definirPosicao.mockResolvedValue({ falha });
      await tocar(/^Cris Lima/);
      await tocar("Pivô", "radio");
      const { titulo, texto } = FRASES[falha];
      expect(screen.getByText(titulo)).toBeOnTheScreen();
      expect(screen.getByText(texto)).toBeOnTheScreen();
      expect(`${titulo} ${texto}`).not.toContain("_");
      expect(banco.ler).toHaveBeenCalledTimes(2);
    },
  );
});

describe("convidar", () => {
  const CONVITE = {
    id: "este",
    codigo: "ab".repeat(32),
    papel: "editor",
    expiraEm: "2099-12-29T12:00:00Z",
  };

  it("cria com o papel e o prazo escolhidos, diz o papel certo e cancela", async () => {
    await abrir(montarEquipe("dono"));
    banco.convidar.mockResolvedValue(valor(CONVITE));
    await tocar("Convidar");
    await tocar(/^Editor/, "radio");
    await tocar("30 dias", "radio");
    await tocar("Criar link");
    expect(banco.convidar).toHaveBeenCalledWith("leoes", "editor", 30);
    expect(screen.getByText(/Quem abrir entra como editor/)).toBeOnTheScreen();
    expect(screen.getByText("prancheta-futsal/convite#aba…")).toBeOnTheScreen();
    expect(screen.getByText(/Cabem mais 47 pessoas/)).toBeOnTheScreen();
    // Inteiro, o código não aparece em lugar nenhum da tela.
    expect(JSON.stringify(screen.toJSON())).not.toContain(CONVITE.codigo);
    await tocar("Cancelar este link");
    expect(banco.cancelarConvite).toHaveBeenCalledWith("este");
    expect(screen.getByText(/^Link cancelado/)).toBeOnTheScreen();
  });

  it("nasce em atleta por 7 dias", async () => {
    await abrir(montarEquipe("dono"));
    banco.convidar.mockResolvedValue(valor({ ...CONVITE, papel: "atleta" }));
    await tocar("Convidar");
    await tocar("Criar link");
    expect(banco.convidar).toHaveBeenCalledWith("leoes", "atleta", 7);
    expect(screen.getByText(/Quem abrir entra como atleta/)).toBeOnTheScreen();
  });

  it.each([
    ["criar o link", banco.convidar, ["Criar link"]],
    ["cancelar o link", banco.cancelarConvite, ["Criar link", "Cancelar este link"]],
  ])("sessão recusada ao %s volta a oferecer o Google", async (_, pedido, passos) => {
    await abrir(montarEquipe("dono"));
    banco.convidar.mockResolvedValue(valor(CONVITE));
    pedido.mockResolvedValue({ falha: "entre_de_novo" });
    conta.encerrarSessao.mockImplementation(async () => {
      conta.lerConta.mockResolvedValue(valor(null));
      return true;
    });
    for (const passo of ["Convidar", ...passos]) await tocar(passo);
    expect(conta.encerrarSessao).toHaveBeenCalledWith(EU.pessoaId);
    expect(screen.getByText("Entre de novo")).toBeOnTheScreen();
    expect(temBotao("Entrar com o Google")).toBe(true);
  });

  it("mostra quantos links ainda valem e cancela todos", async () => {
    await abrir(montarEquipe("editor"));
    banco.contarConvites.mockResolvedValueOnce(valor(2));
    await tocar("Convidar");
    expect(banco.contarConvites).toHaveBeenCalledWith("leoes", ["atleta"]);
    await tocar("Cancelar 2 links que ainda valem");
    expect(banco.cancelarConvites).toHaveBeenCalledWith("leoes");
    expect(screen.getByText(/^Links cancelados/)).toBeOnTheScreen();
    expect(temBotao(/ainda val/)).toBe(false);
  });
});

describe("trocar de equipe", () => {
  const SUB = montarEquipe("atleta", { id: "sub", nome: "Sub-20" });

  it("abre a escolhida, e lembra dela na próxima vez", async () => {
    await abrir(montarEquipe("dono"), SUB);
    await tocar(/^Equipe Leões/);
    await tocar("Sub-20. Você é atleta, 4 pessoas", "radio");
    expect(botao(/^Equipe Sub-20/)).toBeOnTheScreen();
    expect(temBotao("Convidar")).toBe(false);
    await screen.unmount();
    await render(<TelaDeEquipe />);
    expect(botao(/^Equipe Sub-20/)).toBeOnTheScreen();
  });

  it("de uma equipe que não é mais da pessoa, mostra outra", async () => {
    await AsyncStorage.setItem("prancheta:equipe:escolhida", "de-antes");
    await abrir(SUB);
    expect(botao(/^Equipe Sub-20/)).toBeOnTheScreen();
  });

  it("cria outra pelo painel e abre nela; renomeia a aberta", async () => {
    await abrir(montarEquipe("dono"));
    await tocar(/Trocar$/);
    await tocar(/^Mudar o nome/);
    await fireEvent.changeText(screen.getByLabelText("Nome da equipe"), "Leões FC");
    await tocar("Salvar");
    expect(banco.renomear).toHaveBeenCalledWith("leoes", "Leões FC");
    await tocar(/Trocar$/);
    await tocar(/^Criar outra equipe/);
    banco.criar.mockResolvedValue(valor("sub"));
    banco.ler.mockResolvedValue(valor([montarEquipe("dono"), SUB]));
    await fireEvent.changeText(screen.getByLabelText("Nome da equipe"), "Sub-20");
    await tocar("Criar equipe");
    expect(botao(/^Equipe Sub-20/)).toBeOnTheScreen();
  });
});

describe("a conta", () => {
  it("sair da conta volta para Entrar", async () => {
    await abrir(montarEquipe("atleta"));
    await tocar("Sua conta");
    expect(screen.getByText(EU.email)).toBeOnTheScreen();
    conta.lerConta.mockResolvedValue(valor(null));
    await tocar("Sair da conta");
    expect(conta.sair).toHaveBeenCalledTimes(1);
    expect(temBotao("Entrar com o Google")).toBe(true);
  });

  it("quem é editor sai da equipe, sabendo que os links dela caem", async () => {
    await abrir(montarEquipe("editor"));
    await tocar("Sua conta");
    await tocar("Sair de Leões");
    expect(screen.getByText(/links de convite que você criou/)).toBeOnTheScreen();
    await tocar("Sair da equipe");
    expect(banco.remover).toHaveBeenCalledWith("leoes", "eu");
  });

  it("Técnico com gente não sai: vai à lista, com a dica de quem tocar", async () => {
    await abrir(montarEquipe("dono"));
    expect(screen.queryByText(DICA)).toBeNull();
    await tocar("Sua conta");
    await tocar("Sair de Leões");
    expect(screen.getByText("Escolha quem fica no seu lugar")).toBeOnTheScreen();
    expect(screen.getByText(/Passe a posse para alguém e depois saia/)).toBeOnTheScreen();
    expect(temBotao(/^(Sair da equipe|Excluir equipe)$/)).toBe(false);
    await tocar("Escolher pessoa");
    expect(screen.queryByText("Escolha quem fica no seu lugar")).toBeNull();
    expect(screen.getByText(DICA)).toBeOnTheScreen();

    await tocar(/^Cris Lima/);
    await tocar("Passar a posse");
    banco.ler.mockResolvedValue(valor([montarEquipe("editor")]));
    await tocar("Passar a posse");
    expect(banco.passarPosse).toHaveBeenCalledWith("leoes", "cris");
    expect(screen.queryByText(DICA)).toBeNull();
  });

  it("a dica some quando a pessoa vai fazer outra coisa", async () => {
    await abrir(montarEquipe("dono"));
    await tocar("Sua conta");
    await tocar("Sair de Leões");
    await tocar("Escolher pessoa");
    await tocar("Convidar");
    await tocar("Fechar");
    expect(screen.queryByText(DICA)).toBeNull();
  });

  it("Técnico sem mais ninguém sai excluindo a equipe", async () => {
    await abrir(sozinho());
    await tocar("Sua conta");
    await tocar("Sair de Leões");
    expect(screen.getByText("Só tem você na equipe")).toBeOnTheScreen();
    expect(screen.getByText(/O que é só seu continua neste celular/)).toBeOnTheScreen();
    expect(banco.excluirSozinho).not.toHaveBeenCalled();
    banco.ler.mockResolvedValue(valor([]));
    await tocar("Excluir equipe");
    expect(banco.excluirSozinho).toHaveBeenCalledWith("leoes");
    expect(screen.getByText("Oi, Dani")).toBeOnTheScreen();
  });

  it("alguém entrou enquanto Técnico saía: a equipe fica, e a tela pede para escolher", async () => {
    await abrir(sozinho());
    await tocar("Sua conta");
    await tocar("Sair de Leões");
    banco.excluirSozinho.mockResolvedValue({ falha: "nada_mudou" });
    banco.ler.mockResolvedValue(valor([montarEquipe("dono")]));
    await tocar("Excluir equipe");
    expect(screen.getByText("Escolha quem fica no seu lugar")).toBeOnTheScreen();
  });

  it("excluir diz que equipes vão junto, e depois tira a conta do aparelho", async () => {
    const sozinha = montarEquipe("dono", { nome: "Só eu" });
    await abrir({ ...sozinha, membros: sozinha.membros.slice(0, 1) });
    await tocar("Sua conta");
    await tocar("Excluir minha conta");
    expect(
      screen.getByText(/^Só tem você em Só eu: essa equipe também é apagada/),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^A conta dani@exemplo.test é excluída: nome, foto/)).toBeOnTheScreen();
    banco.excluirConta.mockImplementation(async () => {
      conta.lerConta.mockResolvedValue(valor(null));
      return valor(null);
    });
    await tocar("Excluir minha conta");
    expect(banco.excluirConta).toHaveBeenCalledTimes(1);
    expect(conta.sair).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Sua conta foi excluída.")).toBeOnTheScreen();
  });

  it("Técnico com gente na equipe não exclui a conta antes de passar a posse", async () => {
    await abrir(montarEquipe("dono"));
    await tocar("Sua conta");
    await tocar("Excluir minha conta");
    expect(screen.getByText(/Passe a posse de Leões e depois exclua a conta/)).toBeOnTheScreen();
    expect(temBotao("Excluir minha conta")).toBe(false);
    await tocar("Escolher pessoa");
    expect(screen.getByText(DICA)).toBeOnTheScreen();
  });

  it.each([
    ["editor", true],
    ["atleta", false],
  ] as const)("excluir a conta avisa dos convites que caem: %s, %s", async (papel, avisa) => {
    await abrir(montarEquipe(papel));
    await tocar("Sua conta");
    await tocar("Excluir minha conta");
    expect(screen.getByText(/Não dá para desfazer/)).toBeOnTheScreen();
    const aviso = screen.queryByText("Os convites que você criou deixam de valer.");
    expect(aviso !== null).toBe(avisa);
  });

  it("quando quem segura a conta é outra equipe, é ela que abre", async () => {
    const aberta = montarEquipe("atleta", { id: "azul", nome: "Azul" });
    await abrir(aberta, montarEquipe("dono"));
    await tocar("Sua conta");
    await tocar("Excluir minha conta");
    expect(screen.getByText(/Passe a posse de Leões e/)).toBeOnTheScreen();
    await tocar("Escolher pessoa");
    expect(botao(/^Equipe Leões/)).toBeOnTheScreen();
    expect(screen.getByText(DICA)).toBeOnTheScreen();
  });
});

describe("outra aba trocou de conta", () => {
  let voltarParaAFrente: () => Promise<void>;
  beforeEach(() => {
    voltarParaAFrente = esperarAVolta();
  });
  const trocarDeConta = (...equipes: Parameters<typeof entrarCom>) => {
    conta.lerConta.mockResolvedValue(valor(OUTRA));
    banco.ler.mockResolvedValue(valor(equipes));
  };
  const SO_ATLETA = montarEquipe("atleta");

  it.each([
    ["Excluir minha conta", ["Sua conta", "Excluir minha conta"]],
    ["Sair da equipe", ["Sua conta", "Sair de Leões"]],
    ["Sair da conta", ["Sua conta"]],
  ])("a folha com %s não passa para a conta nova", async (nome, passos) => {
    await abrir(SO_ATLETA);
    for (const passo of passos) await tocar(passo);
    expect(temBotao(nome)).toBe(true);
    trocarDeConta(SO_ATLETA);
    await voltarParaAFrente();
    expect(temBotao(nome)).toBe(false);
    expect(temBotao("Sua conta")).toBe(true);
  });

  it.each([
    ["Convidar", ["Convidar"]],
    ["Mudar o nome", [/Trocar$/, "Mudar o nome"]],
    ["Criar outra equipe", [/Trocar$/, "Criar outra equipe"]],
    ["Cris Lima", [/^Cris Lima/]],
    ["Excluir Leões?", [/Trocar$/, "Excluir Leões"]],
  ] as const)("nem a folha %s", async (titulo, passos) => {
    await abrir(montarEquipe("dono"));
    for (const passo of passos) await tocar(passo);
    expect(screen.getByRole("heading", { name: titulo })).toBeOnTheScreen();
    trocarDeConta(montarEquipe("dono"));
    await voltarParaAFrente();
    expect(screen.queryByRole("heading", { name: titulo })).toBeNull();
  });

  it("confirmar antes de a tela perceber não exclui a conta nova", async () => {
    await abrir(SO_ATLETA);
    await tocar("Sua conta");
    await tocar("Excluir minha conta");
    trocarDeConta(SO_ATLETA);
    await tocar("Excluir minha conta");
    expect(banco.excluirConta).not.toHaveBeenCalled();
    expect(conta.sair).not.toHaveBeenCalled();
    expect(screen.queryByText(/dani@exemplo.test/)).toBeNull();
  });

  it("recusa que chega depois da troca não tira a conta nova", async () => {
    await abrir();
    conta.encerrarSessao.mockResolvedValue(false);
    banco.criar.mockImplementation(async () => {
      trocarDeConta(SO_ATLETA);
      return { falha: "entre_de_novo" };
    });
    await fireEvent.changeText(screen.getByLabelText("Nome da equipe"), "Leões");
    await tocar("Criar equipe");
    expect(conta.encerrarSessao).toHaveBeenCalledWith(EU.pessoaId);
    expect(screen.getByText("Quem está aqui")).toBeOnTheScreen();
    // A conta nova sai por vontade dela: ninguém foi recusado.
    conta.lerConta.mockResolvedValue(valor(null));
    await voltarParaAFrente();
    expect(screen.getByText("Todo mundo vendo a mesma tática")).toBeOnTheScreen();
  });

  it("recusa atrasada ao abrir: lê de novo, com a conta que ficou", async () => {
    entrarCom(SO_ATLETA);
    banco.ler.mockResolvedValueOnce({ falha: "entre_de_novo" });
    conta.encerrarSessao.mockResolvedValue(false);
    await render(<TelaDeEquipe />);
    expect(conta.encerrarSessao).toHaveBeenCalledWith(EU.pessoaId);
    expect(screen.getByText("Quem está aqui")).toBeOnTheScreen();
  });

  it("sem internet, a equipe de uma não aparece para a outra", async () => {
    await guardarSessaoDe(EU.pessoaId);
    await abrir(SO_ATLETA);
    trocarDeConta();
    banco.ler.mockResolvedValue({ falha: "sem_internet" });
    await voltarParaAFrente();
    expect(screen.getByText("Quem está aqui")).toBeOnTheScreen();
    await guardarSessaoDe(OUTRA.pessoaId);
    await voltarParaAFrente();
    expect(screen.queryByText("Quem está aqui")).toBeNull();
    expect(screen.getByText("Sem internet")).toBeOnTheScreen();
  });
});

describe("excluir a equipe", () => {
  const abrirFolha = async (...equipes: Parameters<typeof entrarCom>) => {
    await abrir(...equipes);
    await tocar(/Trocar$/);
    await tocar("Excluir Leões");
  };
  const CAMPO = /^Para confirmar, escreva o nome da equipe/;

  it.each(["editor", "atleta"] as const)("%s nem vê a opção", async (papel) => {
    await abrir(montarEquipe(papel));
    await tocar(/Trocar$/);
    expect(screen.getByText("Suas equipes")).toBeOnTheScreen();
    expect(temBotao("Criar outra equipe")).toBe(true);
    expect(temBotao(/^Excluir/)).toBe(false);
  });

  it("com gente, diz o que se perde e só vai com o nome escrito", async () => {
    await abrirFolha(montarEquipe("dono"));
    expect(
      screen.getByText(
        "As 12 táticas e os 8 treinos da equipe são apagados para as 3 pessoas. Não dá para desfazer.",
      ),
    ).toBeOnTheScreen();
    await tocar("Excluir equipe");
    expect(screen.getByText("Escreva Leões.")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText(CAMPO), "Leão");
    await tocar("Excluir equipe");
    expect(banco.excluir).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText(CAMPO), " LEOES ");
    banco.ler.mockResolvedValue(valor([montarEquipe("atleta", { id: "sub", nome: "Sub-20" })]));
    await tocar("Excluir equipe");
    expect(banco.excluir).toHaveBeenCalledTimes(1);
    expect(banco.excluir).toHaveBeenCalledWith("leoes");
    expect(botao(/^Equipe Sub-20/)).toBeOnTheScreen();
  });

  it("sem mais ninguém, só confirma", async () => {
    entrarCom(sozinho());
    banco.contarOQueTem.mockResolvedValue(valor({ taticas: 1, treinos: 0, pessoas: 1 }));
    await render(<TelaDeEquipe />);
    await tocar(/Trocar$/);
    await tocar("Excluir Leões");
    expect(
      screen.getByText("A tática da equipe é apagada. Não dá para desfazer."),
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText(CAMPO)).toBeNull();
    await tocar("Voltar");
    expect(banco.excluirSozinho).not.toHaveBeenCalled();
    await tocar(/Trocar$/);
    await tocar("Excluir Leões");
    await tocar("Excluir equipe");
    expect(banco.excluirSozinho).toHaveBeenCalledWith("leoes");
    expect(banco.excluir).not.toHaveBeenCalled();
  });

  it("quem conta mais gente do que a lista mostrava pede o nome", async () => {
    await abrirFolha(sozinho());
    expect(screen.getByLabelText(CAMPO)).toBeOnTheScreen();
  });

  it("sem a contagem não inventa número, e ainda pede o nome", async () => {
    entrarCom(montarEquipe("dono"));
    banco.contarOQueTem.mockResolvedValue({ falha: "defeito" });
    await render(<TelaDeEquipe />);
    await tocar(/Trocar$/);
    await tocar("Excluir Leões");
    const texto = screen.getByText(/^As táticas e os treinos da equipe são apagados para todo/);
    expect(texto).not.toHaveTextContent(/\d/);
    expect(screen.getByLabelText(CAMPO)).toBeOnTheScreen();
  });

  it("não troca de alvo se a equipe some com a folha aberta", async () => {
    const outra = { ...sozinho(), id: "sub", nome: "Sub-20" };
    await abrir(montarEquipe("dono"), outra);
    await tocar(/Trocar$/);
    await tocar("Excluir Leões");
    banco.excluir.mockResolvedValue({ falha: "nada_mudou" });
    banco.ler.mockResolvedValue(valor([outra]));
    await fireEvent.changeText(screen.getByLabelText(CAMPO), "Leões");
    await tocar("Excluir equipe");
    expect(botao(/^Equipe Sub-20/)).toBeOnTheScreen();
    expect(temBotao("Excluir equipe")).toBe(false);
  });
});

describe("o que se apaga, em palavras", () => {
  it.each([
    [
      { taticas: 1, treinos: 1, pessoas: 2 },
      "A tática e o treino da equipe são apagados para as 2",
    ],
    [{ taticas: 2, treinos: 0, pessoas: 2 }, "As 2 táticas da equipe são apagadas para as 2"],
    [{ taticas: 0, treinos: 1, pessoas: 2 }, "O treino da equipe é apagado para as 2"],
    [{ taticas: 0, treinos: 3, pessoas: 2 }, "Os 3 treinos da equipe são apagados para as 2"],
    [{ taticas: 0, treinos: 0, pessoas: 2 }, "A equipe ainda não tem táticas nem treinos. Ela é"],
  ])("%j", (tem, frase) => expect(dizerOQueSeApaga(tem, false)).toContain(frase));
});

describe("o servidor", () => {
  it("sem internet diz, e tentar de novo mostra a equipe", async () => {
    entrarCom(montarEquipe("dono"));
    banco.ler.mockResolvedValueOnce({ falha: "sem_internet" });
    await render(<TelaDeEquipe />);
    expect(screen.getByText("Sem internet")).toBeOnTheScreen();
    expect(screen.getByText(/Suas táticas continuam em Táticas/)).toBeOnTheScreen();
    await usuario.press(botao("Tentar de novo"));
    expect(screen.getByText("Quem está aqui")).toBeOnTheScreen();
  });

  it("cair o sinal depois não apaga o que já está na tela", async () => {
    await guardarSessaoDe(EU.pessoaId);
    await abrir(montarEquipe("dono"));
    banco.ler.mockResolvedValue({ falha: "sem_internet" });
    banco.definirPosicao.mockResolvedValue({ falha: "sem_internet" });
    await tocar(/^Cris Lima/);
    await tocar("Pivô", "radio");
    expect(screen.getByText("Sem internet")).toBeOnTheScreen();
    expect(screen.getByText("Quem está aqui", { includeHiddenElements: true })).toBeTruthy();
  });

  it("sessão que não vale mais apaga a conta do aparelho e pede para entrar", async () => {
    entrarCom();
    banco.ler.mockResolvedValue({ falha: "entre_de_novo" });
    await render(<TelaDeEquipe />);
    expect(screen.getByText("Entre de novo")).toBeOnTheScreen();
    expect(screen.getByText(/^Por segurança, confirme que é você/)).toBeOnTheScreen();
    expect(conta.encerrarSessao).toHaveBeenCalledTimes(1);
    await usuario.press(botao("Entrar com o Google"));
    expect(conta.entrarComGoogle).toHaveBeenCalledWith("/equipe");
  });
});
