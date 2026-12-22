import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";
import { mostrarQuemTemFoco } from "@/compartilhado/controles/mostrarQuemTemFoco";
import type { Treino } from "@/dominio/treino/treino";
import { criarTreino } from "@/dominio/treino/treino";
import {
  botao,
  escrever,
  focados,
  rotas,
  saida,
  TATICAS,
  teclar,
  tentarSair,
  tocar,
  tocarNoEco,
  TREINO,
} from "./calendarioDeTeste";
import { EditorDeTreino } from "./EditorDeTreino";
import type { Etapa } from "./etapas";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./calendarioDeTeste")>("./calendarioDeTeste").simularRotas(),
);
/** Trocado pelo teste de quem pede menos movimento. */
const mockMovimento = { reduzido: false };
jest.mock("react-native-reanimated", () => {
  const real =
    jest.requireActual<typeof import("react-native-reanimated")>("react-native-reanimated");
  const { View: Simples } = jest.requireActual<typeof import("react-native")>("react-native");
  return {
    __esModule: true,
    ...real,
    // A de verdade tira a transição do estilo antes de o teste poder vê-la.
    default: { ...real.default, View: Simples },
    useReducedMotion: () => mockMovimento.reduzido,
  };
});
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const aoSalvar = jest.fn<Promise<boolean>, [Treino]>();
const aoConcluir = jest.fn();
const VAZIO = criarTreino({ id: "novo", dia: "2026-12-23" });

type Aberto = { treino?: Treino; novo?: boolean; etapaInicial?: Etapa };
const abrir = ({ treino = VAZIO, novo = treino === VAZIO, etapaInicial }: Aberto = {}) =>
  render(
    <EditorDeTreino
      treino={treino}
      novo={novo}
      etapaInicial={etapaInicial}
      hoje="2026-12-21"
      treinos={[TREINO]}
      taticas={TATICAS}
      volta={{ para: "/treinos", nome: "Voltar para Treinos" }}
      aoSalvar={aoSalvar}
      aoConcluir={aoConcluir}
    />,
  );
const salvo = () => aoSalvar.mock.lastCall![0];
const escolher = (papel: "radio" | "checkbox", name: string | RegExp) =>
  userEvent.setup().press(screen.getByRole(papel, { name }));
/** Nome de cada linha do roteiro, de cima para baixo. */
const ordem = () =>
  screen
    .getAllByRole("button", { name: / minutos\. Mudar$/ })
    .map(({ props }) => String(props["aria-label"] ?? props.accessibilityLabel).split(",")[0]);

beforeEach(() => {
  jest.clearAllMocks();
  aoSalvar.mockResolvedValue(true);
});

describe("marcar um treino", () => {
  it("vai dos dados ao roteiro, e salva tudo junto", async () => {
    await abrir();
    await escrever("Foco do treino", " Bola parada ");
    await escrever("Local", "Ginásio do bairro");
    await escrever("Objetivo (opcional)", "Sair do bloqueio na hora");
    await tocar("Montar o roteiro");
    expect(screen.getByText("0 de 90 min")).toBeOnTheScreen();
    await tocar("Colocar atividade");
    await escrever("Nome", "Aquecimento");
    await tocar("Mais 5 minutos");
    await tocar("Colocar no roteiro");
    expect(screen.getByText("20 de 90 min")).toBeOnTheScreen();
    await tocar("Salvar treino");
    expect(salvo()).toEqual({
      ...VAZIO,
      foco: "Bola parada",
      local: "Ginásio do bairro",
      objetivo: "Sair do bloqueio na hora",
      roteiro: [{ id: "item-1", tipo: "atividade", nome: "Aquecimento", minutos: 20 }],
    });
    expect(aoConcluir).toHaveBeenCalledTimes(1);
    expect(rotas.soltar).toHaveBeenCalled();
  });

  it("a atividade não nasce com nome que não se vê, nem com a marca que veio colada", async () => {
    await abrir({ treino: TREINO, etapaInicial: "roteiro" });
    await tocar("Colocar atividade");
    await escrever("Nome", "\u200b");
    await tocar("Colocar no roteiro");
    expect(screen.getByText("Dê um nome à atividade.")).toBeOnTheScreen();
    await escrever(/^Nome/, "\u200e Jogo \u2066 livre");
    await tocar("Colocar no roteiro");
    await tocar("Salvar treino");
    expect(salvo().roteiro.at(-1)).toMatchObject({ nome: "Jogo livre" });
  });

  it("não segue sem foco e local, e diz o que falta", async () => {
    await abrir();
    expect(screen.queryByText("Diga o foco do treino.")).toBeNull();
    await tocar("Montar o roteiro");
    expect(screen.getByText("Diga o foco do treino.")).toBeOnTheScreen();
    expect(screen.getByText("Diga onde vai ser.")).toBeOnTheScreen();
    expect(focados().at(-1)).toMatch(/^Foco do treino/);
    await escrever(/^Foco do treino/, "Físico");
    expect(screen.queryByText("Diga o foco do treino.")).toBeNull();
    await tocar("Montar o roteiro");
    expect(focados().at(-1)).toMatch(/^Local/);
  });

  it("o segundo toque de Pronto não vai para o roteiro", async () => {
    await abrir({ treino: TREINO });
    await tocar(/^Começa/);
    await tocar("Pronto");
    await tocarNoEco("Montar o roteiro");
    expect(screen.queryByTestId("lista-do-roteiro")).toBeNull();
    await tocar("Montar o roteiro");
    expect(screen.getByTestId("lista-do-roteiro")).toBeOnTheScreen();
  });

  it("a hora abre com o foco na escolhida, e as setas andam pela grade", async () => {
    await abrir();
    const focos = jest.mocked(View.prototype.focus);
    await tocar(/^Começa/);
    const hora = (name: string) => screen.getByRole("radio", { name });
    expect(focos).toHaveBeenCalledTimes(1);
    expect((focos.mock.contexts[0] as unknown as { props: object }).props).toMatchObject({
      role: "radio",
      accessibilityState: { checked: true },
    });
    await teclar(hora("20h"), "ArrowUp");
    expect(hora("14h")).toBeChecked();
    await teclar(hora("14h"), "ArrowRight");
    expect(hora("15h")).toBeChecked();
    await teclar(hora("15h"), "ArrowDown");
    await teclar(hora("21h"), "ArrowDown");
    expect(hora("3h")).toBeChecked();
    await teclar(hora("00"), "ArrowDown");
    expect(hora("15")).toBeChecked();
  });

  it("na folha do dia, o calendário tem a altura de seis semanas em todo mês", async () => {
    await abrir();
    await tocar(/^Dia: /);
    const { style } = screen.getByTestId("semanas").props;
    expect(StyleSheet.flatten(style).minHeight).toBe(6 * 44);
  });

  it("troca o dia pelo calendário, que mostra os já marcados", async () => {
    await abrir();
    await tocar("Dia: Quarta, 23 de dezembro. Trocar");
    // "Mostrado abaixo" é só da tela de Treinos: na folha não há nada abaixo.
    expect(botao("Quarta, 23 de dezembro de 2026, escolhido")).toBeOnTheScreen();
    expect(botao(/^Terça, 22 de dezembro.*treino: Bola parada$/)).toBeOnTheScreen();
    await tocar("Próximo mês");
    await tocar(/^Segunda, 4 de janeiro/);
    expect(botao("Dia: Segunda, 4 de janeiro de 2027. Trocar")).toBeOnTheScreen();
  });

  it("mudar o começo leva o fim, e avisa quando ele cai no dia seguinte", async () => {
    await abrir();
    await tocar(/^Começa/);
    await escolher("radio", "23h");
    await escolher("radio", "15");
    await tocar("Pronto");
    expect(botao(/^Começa: 23h15/)).toBeOnTheScreen();
    expect(botao("Termina (dia seguinte): 0h45. Trocar")).toBeOnTheScreen();
  });

  it("o ✕ fecha a folha da hora com o que já foi escolhido", async () => {
    await abrir();
    await tocar(/^Termina/);
    await escolher("radio", "22h");
    await tocar("Fechar");
    expect(screen.queryByText("Minutos")).toBeNull();
    expect(botao("Termina: 22h30. Trocar")).toBeOnTheScreen();
  });

  it("com o teclado aberto, o campo em foco volta à vista", async () => {
    await abrir();
    expect(screen.getByTestId("dados-do-treino")).toHaveProp("onLayout", mostrarQuemTemFoco);
  });

  it("recusa fim igual ao começo", async () => {
    await abrir({ treino: { ...TREINO, termina: TREINO.comeca } });
    await tocar("Montar o roteiro");
    expect(screen.queryByTestId("lista-do-roteiro")).toBeNull();
    expect(screen.getByRole("alert")).toBeOnTheScreen();
  });
});

describe("o roteiro", () => {
  beforeEach(() => abrir({ treino: TREINO, etapaInicial: "roteiro" }));

  it("coloca várias variantes de uma vez, na ordem em que foram marcadas", async () => {
    await tocar("Colocar tática");
    expect(screen.getAllByText("Já no roteiro")).toHaveLength(2);
    await escolher("checkbox", /^Na ala/);
    await escrever("Buscar tática", "canto");
    await userEvent.setup().press(screen.getByRole("checkbox"));
    await tocar("Colocar 2 no roteiro");
    expect(ordem()).toEqual(["Aquecimento", "Roda", "Canto", "Roda", "Canto"]);
  });

  it("busca a tática pelo nome, sem perder o que foi marcado", async () => {
    await tocar("Colocar tática");
    await escolher("checkbox", /^Na ala/);
    await escrever("Buscar tática", "canto");
    expect(screen.queryByText("Na ala")).toBeNull();
    expect(botao("Colocar 1 no roteiro")).toBeOnTheScreen();
    await escrever("Buscar tática", "xyz");
    await tocar("Ver todas");
    expect(screen.getByText("Na ala")).toBeOnTheScreen();
  });

  it("muda os minutos e diz quanto passou da duração, com palavras", async () => {
    expect(screen.getByText("45 de 90 min")).toBeOnTheScreen();
    await tocar(/^Roda, Na ala/);
    for (let i = 0; i < 10; i++) await tocar("Mais 5 minutos");
    await tocar("Pronto");
    expect(screen.getByText("95 de 90 min · 5 a mais")).toBeOnTheScreen();
  });

  it("os minutos vão de 5 a 180, e param ali", async () => {
    const [item] = TREINO.roteiro;
    await screen.unmount();
    await abrir({
      treino: { ...TREINO, roteiro: [{ ...item!, minutos: 10 }] },
      etapaInicial: "roteiro",
    });
    await tocar(/^Aquecimento/);
    await tocar("Menos 5 minutos");
    await tocar("Menos 5 minutos");
    expect(screen.getAllByText("5 min").length).toBeGreaterThan(0);
    expect(botao("Menos 5 minutos")).toBeDisabled();
    for (let i = 0; i < 36; i++) await tocarNoEco("Mais 5 minutos");
    expect(screen.getAllByText("180 min").length).toBeGreaterThan(0);
    expect(botao("Mais 5 minutos")).toBeDisabled();
    expect(botao("Menos 5 minutos")).toBeEnabled();
  });

  it("um item guardado com minutos quebrados também para nos limites", async () => {
    const [item] = TREINO.roteiro;
    await screen.unmount();
    await abrir({
      treino: { ...TREINO, roteiro: [{ ...item!, minutos: 178 }] },
      etapaInicial: "roteiro",
    });
    await tocar(/^Aquecimento/);
    await tocar("Mais 5 minutos");
    expect(screen.getAllByText("180 min").length).toBeGreaterThan(0);
  });

  it("o segundo toque de Pronto não abre o que estava embaixo dele", async () => {
    await tocar(/^Roda, Na ala/);
    await tocar("Pronto");
    await tocarNoEco("Colocar atividade");
    expect(screen.queryByText("Nova atividade")).toBeNull();
    await tocarNoEco("Colocar tática");
    expect(screen.getByTestId("lista-do-roteiro")).toBeOnTheScreen();
  });

  it("sobe, desce e tira pela folha do item", async () => {
    await tocar(/^Roda, Na ala/);
    await tocar("Subir");
    expect(ordem()).toEqual(["Roda", "Aquecimento", "Canto"]);
    expect(botao("Subir")).toBeDisabled();
    await tocar("Descer");
    await tocar("Descer");
    expect(ordem()).toEqual(["Aquecimento", "Canto", "Roda"]);
    expect(botao("Descer")).toBeDisabled();
    await tocar(/^Tirar do roteiro/);
    expect(ordem()).toEqual(["Aquecimento", "Canto"]);
  });

  it("muda a ordem com as setas na alça, e diz como ficou", async () => {
    await teclar(botao("Mover Aquecimento"), "ArrowDown");
    expect(ordem()).toEqual(["Roda", "Aquecimento", "Canto"]);
    expect(screen.getByText("Aquecimento, Atividade: 2º de 3.")).toBeOnTheScreen();
  });

  describe("arrastando pela alça", () => {
    const dedo = (pageY: number, identifier = 1) => ({
      nativeEvent: { identifier, pageY, touches: [{ identifier, pageY }] },
    });
    const y = (linha: string) =>
      StyleSheet.flatten(screen.getByTestId(`linha-${linha}`).props.style).transform;

    it("a linha segue o dedo, as outras abrem lugar, e solta onde está", async () => {
      const alca = botao("Mover Aquecimento");
      await fireEvent(alca, "responderGrant", dedo(100));
      await fireEvent(alca, "responderMove", dedo(180));
      expect(y("item-1")).toEqual([{ translateY: 80 }]);
      expect(y("item-2")).toEqual([{ translateY: -68 }]);
      expect(y("item-3")).toEqual([{ translateY: 0 }]);
      expect(screen.getByTestId("lista-do-roteiro").props.scrollEnabled).toBe(false);
      await fireEvent(alca, "responderRelease", dedo(180));
      expect(ordem()).toEqual(["Roda", "Aquecimento", "Canto"]);
      expect(screen.getByTestId("lista-do-roteiro").props.scrollEnabled).toBe(true);
    });

    describe("num gesto rápido, em que a tela não se redesenha entre um evento e outro", () => {
      const conferirSolta = () => {
        for (const id of ["item-1", "item-2", "item-3"]) expect(y(id)).toEqual([{ translateY: 0 }]);
        expect(screen.getByTestId("lista-do-roteiro").props.scrollEnabled).toBe(true);
      };

      it("mover e soltar juntos põe a linha onde o dedo soltou", async () => {
        const { props } = botao("Mover Aquecimento");
        await act(() => {
          props.onResponderGrant(dedo(100));
          props.onResponderMove(dedo(236));
          props.onResponderRelease(dedo(236));
        });
        expect(ordem()).toEqual(["Roda", "Canto", "Aquecimento"]);
        conferirSolta();
      });

      it("vale o último lugar do dedo, não o último desenhado", async () => {
        const alca = botao("Mover Aquecimento");
        await fireEvent(alca, "responderGrant", dedo(100));
        await fireEvent(alca, "responderMove", dedo(170));
        const { props } = botao("Mover Aquecimento");
        await act(() => {
          props.onResponderMove(dedo(236));
          props.onResponderRelease(dedo(236));
        });
        expect(ordem()).toEqual(["Roda", "Canto", "Aquecimento"]);
        conferirSolta();
      });

      it("cancelado logo depois de mover, volta e solta a lista", async () => {
        const { props } = botao("Mover Aquecimento");
        await act(() => {
          props.onResponderGrant(dedo(100));
          props.onResponderMove(dedo(236));
          props.onResponderTerminate(dedo(236));
        });
        expect(ordem()).toEqual(["Aquecimento", "Roda", "Canto"]);
        conferirSolta();
      });
    });

    it("a alça não cede o gesto, nem deixa o navegador rolar com ele", () => {
      const { props } = botao("Mover Aquecimento");
      expect(StyleSheet.flatten(props.style)).toMatchObject({ touchAction: "none" });
      expect(props.onResponderTerminationRequest()).toBe(false);
    });

    it.each([
      ["deslizam", false, 120],
      ["mudam de lugar sem deslizar com movimento reduzido", true, 0],
    ])("as outras linhas %s", async (_, reduzido, transitionDuration) => {
      mockMovimento.reduzido = reduzido;
      const alca = botao("Mover Aquecimento");
      await fireEvent(alca, "responderGrant", dedo(100));
      await fireEvent(alca, "responderMove", dedo(180));
      mockMovimento.reduzido = false;
      const { style } = screen.getByTestId("linha-item-2").props;
      expect(StyleSheet.flatten(style)).toMatchObject({ transitionDuration });
    });

    it("longe demais para na ponta, e um segundo dedo não puxa a linha", async () => {
      const alca = botao("Mover Aquecimento");
      await fireEvent(alca, "responderGrant", dedo(100));
      await fireEvent(alca, "responderMove", dedo(900));
      await fireEvent(alca, "responderMove", dedo(100, 2));
      await fireEvent(alca, "responderRelease", dedo(900));
      expect(ordem()).toEqual(["Roda", "Canto", "Aquecimento"]);
    });

    it("interrompido pelo sistema, volta para onde estava", async () => {
      const alca = botao("Mover Aquecimento");
      await fireEvent(alca, "responderGrant", dedo(100));
      await fireEvent(alca, "responderMove", dedo(180));
      await fireEvent(alca, "responderTerminate", dedo(180));
      expect(ordem()).toEqual(["Aquecimento", "Roda", "Canto"]);
    });

    it("encostar sem arrastar abre a folha do item", async () => {
      const alca = botao("Mover Aquecimento");
      await fireEvent(alca, "responderGrant", dedo(100));
      await fireEvent(alca, "responderMove", dedo(103));
      await fireEvent(alca, "responderRelease", dedo(103));
      expect(screen.getByText("Atividade · 1º de 3")).toBeOnTheScreen();
    });
  });
});

it("atividade sem nome não entra", async () => {
  await abrir({ treino: { ...TREINO, roteiro: [] }, etapaInicial: "roteiro" });
  await tocar("Colocar atividade");
  await tocar("Colocar no roteiro");
  expect(screen.getByText("Dê um nome à atividade.")).toBeOnTheScreen();
});

it("tática que sumiu continua no roteiro, como indisponível, e é salva como estava", async () => {
  const sumida = { id: "sumiu", nome: "Pisada" };
  const item = {
    id: "item-9",
    tipo: "tatica" as const,
    minutos: 10,
    tatica: sumida,
    variante: { id: "v", nome: "Corta" },
  };
  await abrir({ treino: { ...TREINO, roteiro: [item] }, etapaInicial: "roteiro" });
  expect(screen.getByText("Pisada")).toBeOnTheScreen();
  expect(screen.getByText("Indisponível · Corta")).toBeOnTheScreen();
  await tocar(/^Pisada/);
  await tocar("Mais 5 minutos");
  await tocar("Pronto");
  await tocar("Salvar treino");
  expect(salvo().roteiro).toEqual([{ ...item, minutos: 15 }]);
});

describe("sair", () => {
  it("sem mudança, sai sem perguntar", async () => {
    await abrir({ treino: TREINO });
    expect(saida.segura).toBe(false);
  });

  it("com mudança, pergunta antes, e ficar mantém o que foi escrito", async () => {
    await abrir({ treino: TREINO });
    await escrever("Foco do treino", "Outro");
    expect(saida.segura).toBe(true);
    await tentarSair();
    expect(screen.getByText("Sair sem salvar?")).toBeOnTheScreen();
    await tocar("Continuar editando");
    expect(screen.getByDisplayValue("Outro")).toBeOnTheScreen();
    expect(saida.repetir).not.toHaveBeenCalled();
  });

  it("voltar do roteiro e das táticas fecha só a etapa, sem perguntar nem perder", async () => {
    await abrir({ treino: TREINO });
    await escrever("Foco do treino", "Outro");
    await tocar("Montar o roteiro");
    await tocar("Colocar tática");
    await tentarSair();
    expect(screen.getByTestId("lista-do-roteiro")).toBeOnTheScreen();
    await tentarSair();
    expect(screen.queryByText("Sair sem salvar?")).toBeNull();
    expect(screen.getByDisplayValue("Outro")).toBeOnTheScreen();
  });

  it("a seta das etapas de dentro volta uma etapa, mesmo sem tela atrás", async () => {
    rotas.temTelaAtras = false;
    await abrir({ treino: TREINO });
    await tocar("Montar o roteiro");
    await tocar("Colocar tática");
    await tocar("Voltar para o roteiro");
    expect(screen.getByTestId("lista-do-roteiro")).toBeOnTheScreen();
    await tocar("Voltar para os dados");
    expect(screen.getByTestId("dados-do-treino")).toBeOnTheScreen();
    expect(rotas.navegar).not.toHaveBeenCalled();
    rotas.temTelaAtras = true;
  });

  describe("com táticas marcadas e não colocadas", () => {
    beforeEach(async () => {
      await abrir({ treino: TREINO, etapaInicial: "roteiro" });
      await tocar("Colocar tática");
      await escolher("checkbox", /^Na ala/);
      expect(saida.segura).toBe(true);
    });

    it.each<[string, () => Promise<unknown>]>([
      ["a seta", () => tocar("Voltar para o roteiro")],
      ["o voltar do aparelho", tentarSair],
    ])("%s pergunta antes de perdê-las", async (_, voltar) => {
      await voltar();
      expect(screen.getByText("Voltar sem colocar a tática?")).toBeOnTheScreen();
      expect(screen.getByText("1 variante marcada ainda não entrou no roteiro.")).toBeOnTheScreen();
      await tocar("Continuar escolhendo");
      expect(screen.getByRole("checkbox", { name: /^Na ala/ })).toBeChecked();
    });

    it("quem chegou por um link também é segurado: não há etapa a fechar, mas há o que perder", async () => {
      rotas.temTelaAtras = false;
      await screen.rerender(<View />);
      await abrir({ treino: TREINO, etapaInicial: "roteiro" });
      await tocar("Colocar tática");
      expect(saida.segura).toBe(false);
      await escolher("checkbox", /^Na ala/);
      expect(saida.segura).toBe(true);
      rotas.temTelaAtras = true;
    });

    it("dali mesmo as coloca", async () => {
      await tocar("Voltar para o roteiro");
      await userEvent.setup().press(screen.getAllByText("Colocar 1 no roteiro").at(-1)!);
      expect(ordem()).toEqual(["Aquecimento", "Roda", "Canto", "Roda"]);
    });

    it("ou volta sem elas, e então não há o que salvar", async () => {
      await tocar("Voltar para o roteiro");
      await tocar("Voltar sem colocar");
      expect(ordem()).toEqual(["Aquecimento", "Roda", "Canto"]);
      expect(saida.segura).toBe(false);
      await tocar("Colocar tática");
      expect(screen.getByRole("checkbox", { name: /^Na ala/ })).not.toBeChecked();
    });
  });

  it("voltar com uma folha aberta fecha só a folha", async () => {
    await abrir({ treino: TREINO, etapaInicial: "roteiro" });
    expect(saida.segura).toBe(false);
    await tocar("Colocar atividade");
    expect(saida.segura).toBe(true);
    await tentarSair();
    expect(screen.queryByText("Nova atividade")).toBeNull();
    expect(screen.getByTestId("lista-do-roteiro")).toBeOnTheScreen();
    expect(saida.segura).toBe(false);
  });

  it("aparelho que não grava: avisa, fica na tela e deixa tentar de novo", async () => {
    aoSalvar.mockResolvedValue(false);
    await abrir({ treino: TREINO, etapaInicial: "roteiro" });
    await teclar(botao("Mover Aquecimento"), "ArrowDown");
    await tocar("Salvar treino");
    expect(screen.getByText("Não foi possível salvar")).toBeOnTheScreen();
    expect(aoConcluir).not.toHaveBeenCalled();
    aoSalvar.mockResolvedValue(true);
    await tocar("Tentar de novo");
    expect(aoConcluir).toHaveBeenCalled();
  });
});
