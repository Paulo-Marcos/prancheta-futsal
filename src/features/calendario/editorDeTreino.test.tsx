import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { mostrarQuemTemFoco } from "@/compartilhado/controles/mostrarQuemTemFoco";
import type { Treino } from "@/dominio/treino/treino";
import { criarTreino } from "@/dominio/treino/treino";
import {
  botao,
  escrever,
  rotas,
  saida,
  TATICAS,
  teclar,
  tentarSair,
  tocar,
  TREINO,
} from "./calendarioDeTeste";
import { EditorDeTreino } from "./EditorDeTreino";
import type { Etapa } from "./etapas";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./calendarioDeTeste")>("./calendarioDeTeste").simularRotas(),
);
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

  it("não segue sem foco e local, e diz o que falta", async () => {
    await abrir();
    expect(screen.queryByText("Diga o foco do treino.")).toBeNull();
    await tocar("Montar o roteiro");
    expect(screen.getByText("Diga o foco do treino.")).toBeOnTheScreen();
    expect(screen.getByText("Diga onde vai ser.")).toBeOnTheScreen();
    await escrever(/^Foco do treino/, "Físico");
    expect(screen.queryByText("Diga o foco do treino.")).toBeNull();
  });

  it("troca o dia pelo calendário, que mostra os já marcados", async () => {
    await abrir();
    await tocar("Dia: Quarta, 23 de dezembro. Trocar");
    expect(botao(/^Terça, 22 de dezembro.*treino: Bola parada$/)).toBeOnTheScreen();
    await tocar("Próximo mês");
    await tocar(/^Segunda, 4 de janeiro/);
    expect(botao("Dia: Segunda, 4 de janeiro. Trocar")).toBeOnTheScreen();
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
    // A janela ignora o segundo toque de um toque duplo.
    const agora = jest.spyOn(Date, "now").mockReturnValue(Date.now() + 1000);
    await tocar("Tentar de novo");
    expect(aoConcluir).toHaveBeenCalled();
    agora.mockRestore();
  });
});
