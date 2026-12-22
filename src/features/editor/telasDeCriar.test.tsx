import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { Redirect } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { temMarcadores } from "@/dominio/jogada/formacoes";
import { agruparTipos } from "@/dominio/tatica/tipos";
import { taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";
import { AvisoDeLeitura } from "./AvisoDeLeitura";
import { comecarTatica } from "./comeco";
import { EditorDeNova } from "./EditorDeNova";
import { EscolhaDeTipo } from "./EscolhaDeTipo";
import { passarOEco, TATICA, tentarSair } from "./editorDeTeste";
import { saida, tela } from "./rotasDeTeste";
import { TaticaPropria } from "./TaticaPropria";
import type { Leitura } from "./useTaticasGuardadas";
import { TelaDeCopiar } from "./TelaDeCopiar";
import { TelaDeCriar } from "./TelaDeCriar";
import { TelaDeDetalhes } from "./TelaDeDetalhes";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./rotasDeTeste")>("./rotasDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const pessoa = userEvent.setup();
const botao = (name: string | RegExp) => screen.getByRole("button", { name });
const tocar = (name: string | RegExp) => pessoa.press(botao(name));
const opcao = (name: string) => screen.getByRole("radio", { name });
const escrever = (nome: RegExp, texto: string) =>
  fireEvent.changeText(screen.getByLabelText(nome), texto);
async function escolherTipo(nome: string) {
  await tocar(/^Tipo: /);
  await tocar(nome);
}
/** Segue para "Começar de". O botão que nasce ali ignora o eco do toque. */
async function continuar() {
  await tocar("Continuar");
  passarOEco();
}
const guardou = jest.fn<Promise<boolean>, [unknown]>();

afterEach(() => jest.restoreAllMocks());
beforeEach(async () => {
  jest.clearAllMocks();
  guardou.mockResolvedValue(true);
  await AsyncStorage.clear();
});

describe("Criar tática", () => {
  const aoAbrirQuadra = jest.fn();
  const aoCopiar = jest.fn();
  const criar = () => (
    <TelaDeCriar
      grupos={agruparTipos([])}
      aoCriarTipo={guardou}
      aoAbrirQuadra={aoAbrirQuadra}
      aoCopiar={aoCopiar}
    />
  );
  beforeEach(async () => {
    tela.emFoco = true;
    await render(criar());
  });

  it("exige nome para abrir a quadra", async () => {
    await escrever(/^Nome/, "   ");
    await continuar();
    expect(screen.queryByRole("button", { name: "Abrir a quadra" })).toBeNull();
    expect(aoAbrirQuadra).not.toHaveBeenCalled();
    expect(screen.getByText("Dê um nome à tática.")).toBeOnTheScreen();
  });

  it("as formações ficam com a altura que sobra, para o botão caber em tela baixa", async () => {
    await escrever(/^Nome/, "Saída");
    await continuar();
    const { flexGrow } = StyleSheet.flatten(screen.getByLabelText("Começar de").props.style);
    expect(flexGrow).toBe(1);
  });

  it("leva nome, tipo e formação", async () => {
    await escrever(/^Nome/, " Saída ");
    await escolherTipo("Saída de pressão");
    await continuar();
    await pessoa.press(opcao("2-2"));
    await tocar("Abrir a quadra");
    expect(aoAbrirQuadra).toHaveBeenCalledWith({
      nome: "Saída",
      tipo: "Saída de pressão",
      formacao: "2-2",
    });
  });

  it("oferece as cinco formações e a cópia, que leva o nome já escrito", async () => {
    await escrever(/^Nome/, "Minha");
    await continuar();
    for (const nome of ["3-1", "4-0", "2-2", "Escanteio", "Lateral"]) {
      expect(opcao(nome)).toBeOnTheScreen();
    }
    await tocar("Copiar pronta");
    expect(aoCopiar).toHaveBeenCalledWith("Minha");
  });

  it("começa no ataque, e cada parte traz as suas partidas", async () => {
    expect(opcao("Ataque. Bola parada, rotação")).toBeChecked();
    await escrever(/^Nome/, "Marcação");
    await pessoa.press(opcao("Defesa. Marcação"));
    await continuar();
    for (const nome of ["1-2-1", "2-2", "3-1", "Escanteio", "Lateral"]) {
      expect(opcao(nome)).toBeOnTheScreen();
    }
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(opcao("1-2-1")).toBeChecked();
    // As prontas são de ataque.
    expect(screen.queryByRole("button", { name: "Copiar pronta" })).toBeNull();
    await tocar("Abrir a quadra");
    expect(aoAbrirQuadra).toHaveBeenCalledWith({
      nome: "Marcação",
      tipo: "Rotação",
      parte: "defesa",
      formacao: "1-2-1",
    });
  });

  it("voltar uma etapa mantém o que já foi escolhido, pela seta e pelo aparelho", async () => {
    expect(saida.segura).toBe(false);
    await escrever(/^Nome/, "Saída");
    await pessoa.press(opcao("Inteira. Saída, contra-ataque"));
    await continuar();
    await pessoa.press(opcao("Pressão alta"));
    await tocar("Voltar para o nome e a parte");
    expect(screen.getByLabelText(/^Nome/).props.value).toBe("Saída");
    expect(opcao("Inteira. Saída, contra-ataque")).toBeChecked();
    await continuar();
    expect(opcao("Pressão alta")).toBeChecked();
    expect(saida.segura).toBe(true);
    await act(() => saida.tentar({ repeat: saida.repetir }));
    expect(botao("Continuar")).toBeOnTheScreen();
    expect(saida.segura).toBe(false);
  });

  it("só segura a saída enquanto está na frente: copiar deixa a tela atrás", async () => {
    await escrever(/^Nome/, "Saída");
    await continuar();
    expect(saida.segura).toBe(true);
    tela.emFoco = false;
    await screen.rerender(criar());
    expect(saida.segura).toBe(false);
    // De volta da cópia, voltar é de novo uma etapa.
    tela.emFoco = true;
    await screen.rerender(criar());
    expect(saida.segura).toBe(true);
  });

  it("a etapa nova recebe o foco, para o leitor de tela dizer que mudou", async () => {
    const focar = jest.spyOn(View.prototype, "focus");
    await escrever(/^Nome/, "Saída");
    await continuar();
    const quem = focar.mock.contexts.at(-1) as unknown as { props: Record<string, unknown> };
    expect(quem.props["aria-label"] ?? quem.props.accessibilityLabel).toBe("Começar de");
  });

  it("na inteira, o cartão mostra a metade em que a bola começa", async () => {
    await escrever(/^Nome/, "Saída");
    await pessoa.press(opcao("Inteira. Saída, contra-ataque"));
    await continuar();
    const topo = (nome: string) =>
      opcao(nome).queryAll(({ type }) => type === "RNSVGSvgView")[0]!.props.minY;
    expect(topo("3-1")).toBe(17.6);
    expect(topo("Pressão alta")).toBe(-2);
  });

  it("trocar de parte troca a partida, que podia não existir na outra", async () => {
    await escrever(/^Nome/, "Saída");
    await pessoa.press(opcao("Inteira. Saída, contra-ataque"));
    await continuar();
    await pessoa.press(opcao("Contra-ataque"));
    await tocar("Voltar para o nome e a parte");
    await pessoa.press(opcao("Ataque. Bola parada, rotação"));
    await continuar();
    await tocar("Abrir a quadra");
    expect(aoAbrirQuadra).toHaveBeenCalledWith({
      nome: "Saída",
      tipo: "Rotação",
      formacao: "3-1",
    });
  });

  it("o toque duplo em Continuar não abre a quadra, e abrir solta a tela", async () => {
    await escrever(/^Nome/, "Saída");
    await tocar("Continuar");
    await fireEvent.press(botao("Abrir a quadra"));
    expect(aoAbrirQuadra).not.toHaveBeenCalled();
    passarOEco();
    await tocar("Abrir a quadra");
    expect(saida.soltar).toHaveBeenCalledTimes(1);
    expect(aoAbrirQuadra).toHaveBeenCalledTimes(1);
  });

  it("mostra os tipos em grupos, com o escolhido marcado, e fecha ao escolher", async () => {
    await tocar("Tipo: Rotação. Trocar");
    expect(screen.getByText("Número diferente em quadra")).toBeOnTheScreen();
    expect(screen.queryByText("Criados pela equipe")).toBeNull();
    expect(botao("Rotação, marcado")).toBeOnTheScreen();
    await tocar("Goleiro-linha");
    expect(screen.queryByText("Tipo da tática")).toBeNull();
    expect(botao("Tipo: Goleiro-linha. Trocar")).toBeOnTheScreen();
  });

  it("cria um tipo e já o deixa marcado", async () => {
    await tocar(/^Tipo: /);
    await tocar("Novo tipo");
    await escrever(/^Nome do tipo/, "  Contra   ataque ");
    await tocar("Criar tipo");
    expect(guardou).toHaveBeenCalledWith("Contra ataque");
    expect(screen.queryByRole("button", { name: "Criar tipo" })).toBeNull();
    await escrever(/^Nome/, "Saída");
    await continuar();
    await tocar("Abrir a quadra");
    expect(aoAbrirQuadra.mock.lastCall![0].tipo).toBe("Contra ataque");
  });

  it.each([
    ["", "Dê um nome ao tipo."],
    ["rotacao", "“Rotação” já está na lista."],
  ])("não cria o tipo %j", async (nome, recado) => {
    await tocar(/^Tipo: /);
    await tocar("Novo tipo");
    await escrever(/^Nome do tipo/, nome);
    await tocar("Criar tipo");
    expect(screen.getByText(recado)).toBeOnTheScreen();
    expect(guardou).not.toHaveBeenCalled();
  });

  it("só manda liberar espaço quando é isso que falta", async () => {
    await tocar(/^Tipo: /);
    await tocar("Novo tipo");
    await escrever(/^Nome do tipo/, "\u200e Quadrante \u200f");
    guardou.mockRejectedValueOnce(Object.assign(new Error(), { name: "QuotaExceededError" }));
    await tocar("Criar tipo");
    expect(screen.getByText(/Libere espaço/)).toBeOnTheScreen();
    guardou.mockResolvedValueOnce(false);
    await tocar("Criar tipo");
    expect(screen.getByText("O aparelho não guardou. Tente de novo.")).toBeOnTheScreen();
    await tocar("Criar tipo");
    expect(guardou).toHaveBeenLastCalledWith("Quadrante");
    expect(botao("Tipo: Quadrante. Trocar")).toBeOnTheScreen();
  });

  it("não aceita nome só com o que não se vê, e abre a quadra com o nome limpo", async () => {
    await escrever(/^Nome/, "\u200b\u200e");
    await continuar();
    expect(screen.getByText("Dê um nome à tática.")).toBeOnTheScreen();
    expect(aoAbrirQuadra).not.toHaveBeenCalled();
    await escrever(/^Nome/, "\u200e Saída \u2066 nossa");
    await continuar();
    await tocar("Abrir a quadra");
    expect(aoAbrirQuadra).toHaveBeenCalledWith(expect.objectContaining({ nome: "Saída nossa" }));
  });

  it("diz quando o aparelho não guardou o tipo", async () => {
    guardou.mockResolvedValue(false);
    await tocar(/^Tipo: /);
    await tocar("Novo tipo");
    await escrever(/^Nome do tipo/, "Quadrante");
    await tocar("Criar tipo");
    expect(screen.getByText(/^O aparelho não guardou/)).toBeOnTheScreen();
    await tocar("Cancelar");
    expect(botao("Tipo: Rotação. Trocar")).toBeOnTheScreen();
  });
});

it("Copiar mostra tipo e tamanho, e entrega a tática tocada", async () => {
  const aoCopiar = jest.fn();
  await render(
    <TelaDeCopiar
      prontas={[TATICA]}
      volta={{ para: "/criar", nome: "Voltar" }}
      aoCopiar={aoCopiar}
    />,
  );
  expect(screen.getByText("Rotação · 2 passos")).toBeOnTheScreen();
  await tocar(/^Roda/);
  expect(aoCopiar).toHaveBeenCalledWith(TATICA);
});

describe("o começo pedido pelo endereço", () => {
  const pedido = { nome: " Saída ", tipo: "Quadrante", formacao: "4-0" };

  it("monta a formação, com o tipo que a pessoa criou", () => {
    const nova = comecarTatica("n1", pedido, [])!;
    expect(nova).toMatchObject({ id: "n1", nome: "Saída", tipo: "Quadrante", sistema: "4-0" });
    expect(temMarcadores(nova.variantes[0].desenho)).toBe(true);
  });

  it.each([
    ["defesa", "1-2-1"],
    ["inteira", "Contra-ataque"],
  ])("monta a partida da parte: %s", (parte, formacao) => {
    const nova = comecarTatica("n1", { ...pedido, parte, formacao }, [])!;
    expect(nova.variantes[0].desenho.parte).toBe(parte);
    expect(comecarTatica("n1", { ...pedido, formacao }, [])).toBeNull();
  });

  it("abre com o primeiro de cada quando o endereço repete um dado", async () => {
    const repetido = { ...pedido, nome: ["Saída", "Outra"], formacao: ["2-2", "4-0"] };
    await render(<EditorDeNova pedido={repetido} prontas={[]} aoConcluir={jest.fn()} />);
    expect(screen.getByText("Saída")).toBeOnTheScreen();
    expect(comecarTatica("n1", repetido, [])).toMatchObject({ nome: "Saída", sistema: "2-2" });
    expect(comecarTatica("n1", { copiar: ["roda", "x"], nome: ["", "b"] }, [TATICA])!.nome).toBe(
      "Roda (cópia)",
    );
  });

  it("copia a pronta com id próprio", () => {
    const copia = comecarTatica("n1", { copiar: "roda", nome: "" }, [TATICA]);
    expect(copia).toEqual({ ...TATICA, id: "n1", nome: "Roda (cópia)" });
  });

  it.each([
    ["sem nome", { ...pedido, nome: " " }],
    ["sem tipo", { ...pedido, tipo: undefined }],
    ["formação que não existe", { ...pedido, formacao: "5-0" }],
    ["parte que não existe", { ...pedido, parte: "metade" }],
    ["cópia de quem não existe", { copiar: "sumiu" }],
  ])("volta a Criar: %s", async (_, ruim) => {
    expect(comecarTatica("n1", ruim, [TATICA])).toBeNull();
    await render(<EditorDeNova pedido={ruim} prontas={[TATICA]} aoConcluir={jest.fn()} />);
    expect(jest.mocked(Redirect).mock.lastCall![0]).toEqual({ href: "/criar" });
  });

  it("a nova fica no aparelho ao concluir, e abre depois pelo id", async () => {
    const aoConcluir = jest.fn();
    await render(<EditorDeNova pedido={pedido} prontas={[]} aoConcluir={aoConcluir} />);
    await tocar("Concluir");
    const { taticas } = await taticasNoAparelho.ler();
    expect(taticas.map(({ nome }) => nome)).toEqual(["Saída"]);
    expect(aoConcluir).toHaveBeenCalledWith(taticas[0]!.id);
    await render(
      <TaticaPropria id={taticas[0]!.id} senao={<Text>Não está aqui</Text>}>
        {({ nome }, { grupos }) => <Text>{`${nome}, ${grupos.at(-1)!.tipos[0]}`}</Text>}
      </TaticaPropria>,
    );
    expect(await screen.findByText("Saída, Quadrante")).toBeOnTheScreen();
  });
});

describe("abrir uma tática da pessoa", () => {
  const abrir = (id: string) =>
    render(
      <TaticaPropria id={id} senao={<Text>Não está aqui</Text>}>
        {({ nome }) => <Text>{nome}</Text>}
      </TaticaPropria>,
    );

  it("diz que não existe só quando não existe", async () => {
    await abrir("sumiu");
    expect(await screen.findByText("Não está aqui")).toBeOnTheScreen();
  });

  it("diz que está danificada", async () => {
    await AsyncStorage.setItem("prancheta:tatica:ruim", "{");
    await abrir("ruim");
    expect(await screen.findByText("Esta tática não abriu")).toBeOnTheScreen();
    expect(screen.getByText("Ela continua guardada no aparelho.")).toBeOnTheScreen();
  });

  it("diz que veio de um app mais novo, sem chamá-la de quebrada", async () => {
    const [variante] = TATICA.variantes;
    const futura = { ...variante, desenho: { ...variante.desenho, versao: 2 } };
    const valor = JSON.stringify({ ...TATICA, variantes: [futura] });
    await AsyncStorage.setItem("prancheta:tatica:roda", valor);
    await abrir("roda");
    expect(await screen.findByText("Esta tática não abriu")).toBeOnTheScreen();
    expect(screen.getByText(/^Foi feita numa versão mais nova do app/)).toBeOnTheScreen();
  });

  it("diz que está abrindo só quando demora", async () => {
    jest.mocked(AsyncStorage.getAllKeys).mockReturnValueOnce(new Promise(() => {}));
    await abrir("roda");
    expect(screen.queryByText("Abrindo a tática…")).toBeNull();
    expect(await screen.findByText("Abrindo a tática…")).toBeOnTheScreen();
  });

  it("tenta de novo quando o aparelho não deixou ler", async () => {
    await taticasNoAparelho.guardar(TATICA);
    jest.mocked(AsyncStorage.getAllKeys).mockRejectedValueOnce(new Error("bloqueado"));
    await abrir("roda");
    expect(await screen.findByText("Suas táticas não abriram")).toBeOnTheScreen();
    await tocar("Tentar de novo");
    expect(await screen.findByText("Roda")).toBeOnTheScreen();
  });

  describe("na lista", () => {
    const tudo = { taticas: [TATICA], danificadas: [], futuras: [], tipos: [] };
    const avisar = (leitura: Leitura) =>
      render(<AvisoDeLeitura leitura={leitura} aoTentar={jest.fn()} />);

    it("não avisa nada quando está tudo bem", async () => {
      await avisar(tudo);
      expect(screen.toJSON()).toBeNull();
    });

    it("conta as que não abriram e separa as de um app mais novo", async () => {
      await avisar({ ...tudo, danificadas: ["a"], futuras: ["b", "c"] });
      expect(screen.getByText("1 tática não abriu")).toBeOnTheScreen();
      expect(
        screen.getByText("Ela continua guardada no aparelho. As outras estão abaixo."),
      ).toBeOnTheScreen();
      expect(screen.getByText("2 táticas não abriram")).toBeOnTheScreen();
      expect(screen.getByText(/^Foram feitas numa versão mais nova do app/)).toBeOnTheScreen();
    });

    it("diz que está abrindo só quando demora", async () => {
      await avisar("lendo");
      expect(screen.toJSON()).toBeNull();
      expect(await screen.findByText("Abrindo suas táticas…")).toBeOnTheScreen();
    });
  });
});

it("o tipo de uma tática antiga, com o que não se vê, aparece marcado na lista", async () => {
  await render(
    <EscolhaDeTipo
      grupos={agruparTipos(["\u200e Quadrante"])}
      tipo={"\u200e Quadrante"}
      aoEscolher={jest.fn()}
      aoCriar={guardou}
    />,
  );
  await tocar(/^Tipo: /);
  expect(botao("Quadrante, marcado")).toBeOnTheScreen();
  expect(screen.getAllByRole("button", { name: /, marcado$/ })).toHaveLength(1);
});

it("o nome que chega pelo endereço entra limpo", () => {
  const nome = "\u200e Saída \u2066 nossa";
  expect(comecarTatica("nova", { nome, tipo: "Rotação", formacao: "3-1" }, [])).toMatchObject({
    nome: "Saída nossa",
  });
  expect(comecarTatica("nova", { nome, copiar: TATICA.id }, [TATICA])).toMatchObject({
    nome: "Saída nossa",
  });
});

describe("Detalhes", () => {
  const aoConcluir = jest.fn();
  beforeEach(() =>
    render(
      <TelaDeDetalhes
        tatica={TATICA}
        grupos={agruparTipos([])}
        aoCriarTipo={guardou}
        volta={{ para: "/", nome: "Voltar" }}
        aoSalvar={guardou}
        aoConcluir={aoConcluir}
      />,
    ),
  );

  it("muda nome, tipo, sistema e orientação sem tocar no desenho", async () => {
    await escrever(/^Nome/, " Roda 2 ");
    await escolherTipo("Marcação");
    await pessoa.press(opcao("3-1"));
    await escrever(/^Orientação/, " Sem pressa. ");
    await tocar("Salvar tática");
    expect(guardou).toHaveBeenCalledWith({
      ...TATICA,
      nome: "Roda 2",
      tipo: "Marcação",
      sistema: undefined,
      texto: "Sem pressa.",
    });
    expect(aoConcluir).toHaveBeenCalledTimes(1);
  });

  it("não salva sem nome", async () => {
    await escrever(/^Nome/, " ");
    await tocar("Salvar tática");
    expect(screen.getByText("Dê um nome à tática.")).toBeOnTheScreen();
    expect(guardou).not.toHaveBeenCalled();
  });

  it("não salva com nome só do que não se vê", async () => {
    await escrever(/^Nome/, "\u200b");
    await tocar("Salvar tática");
    expect(screen.getByText("Dê um nome à tática.")).toBeOnTheScreen();
    expect(guardou).not.toHaveBeenCalled();
  });

  it("segura a saída com mudança e continua editando se o aparelho recusa", async () => {
    expect(saida.segura).toBe(false);
    guardou.mockResolvedValue(false);
    await escolherTipo("Marcação");
    expect(saida.segura).toBe(true);
    await tentarSair();
    await tocar("Salvar e sair");
    expect(screen.getByText("Não foi possível salvar")).toBeOnTheScreen();
    passarOEco();
    await tocar("Continuar editando");
    expect(botao("Tipo: Marcação. Trocar")).toBeOnTheScreen();
    expect(saida.repetir).not.toHaveBeenCalled();
    guardou.mockResolvedValue(true);
    await tentarSair();
    await tocar("Salvar e sair");
    await act(async () => {});
    expect(saida.repetir).toHaveBeenCalledTimes(1);
  });
});
