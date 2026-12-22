import { render, screen, userEvent, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { Agora } from "@/dominio/treino/agenda";
import { cancelarTreino, type Treino } from "@/dominio/treino/treino";
import { botao, focados, rotas, teclar, tocar, TREINO } from "./calendarioDeTeste";
import { TelaDeTreinos } from "./TelaDeTreinos";
import type { Leitura } from "./useTreinosGuardados";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./calendarioDeTeste")>("./calendarioDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const SEGUNDA: Agora = { dia: "2026-12-21", hora: "15:00" };
const aoMarcar = jest.fn();
const aoTentar = jest.fn();
const guardados = (...bons: Treino[]): Leitura => ({ bons, danificados: [], futuros: [] });
const no = (dia: string, foco: string): Treino => ({ ...TREINO, id: `${dia}-${foco}`, dia, foco });
const abrir = (leitura: Leitura, agora: Agora | null = SEGUNDA) =>
  render(<TelaDeTreinos leitura={leitura} agora={agora} aoTentar={aoTentar} aoMarcar={aoMarcar} />);
const dia = (nome: string) => botao(new RegExp(`^${nome} de `));
const lista = () => within(screen.getByTestId("lista-de-treinos"));

beforeEach(() => jest.clearAllMocks());

describe("sem nenhum treino", () => {
  beforeEach(() => abrir(guardados()));

  it("não inventa treino nem equipe, e convida a marcar o primeiro", async () => {
    expect(screen.getByText("Nenhum treino marcado")).toBeOnTheScreen();
    expect(screen.queryByText(/exemplo/)).toBeNull();
    // Os treinos ficam só neste aparelho: a tela não promete que a equipe os vê.
    expect(screen.queryByText(/todos sabem/)).toBeNull();
    expect(
      screen.getByText("Escolha um dia e junte as táticas que vão para a quadra."),
    ).toBeOnTheScreen();
    await tocar("Marcar o primeiro treino");
    expect(aoMarcar).toHaveBeenCalledWith();
  });

  it("dia tocado sem treino oferece marcar ali", async () => {
    await userEvent.setup().press(dia("Quarta, 23 de dezembro"));
    expect(screen.getByText("Nenhum treino neste dia.")).toBeOnTheScreen();
    await tocar("Marcar treino neste dia");
    expect(aoMarcar).toHaveBeenCalledWith("2026-12-23");
  });
});

describe("com treinos", () => {
  const cancelado = cancelarTreino(no("2026-12-24", "Físico"));
  beforeEach(() =>
    abrir(
      guardados(
        no("2026-12-29", "Saída"),
        no("2026-12-15", "Passado"),
        no("2026-12-22", "Bola parada"),
        cancelado,
      ),
    ),
  );

  it("lista os próximos em ordem, com quando, quanto e que táticas", () => {
    const focos = lista().getAllByText(/^(Bola parada|Físico|Saída|Passado)$/);
    expect(focos.map((no) => no.props.children)).toEqual(["Bola parada", "Físico", "Saída"]);
    expect(screen.getByText("Amanhã, 20h · 90 min")).toBeOnTheScreen();
    expect(screen.getAllByText("Roda, Canto")).toHaveLength(3);
  });

  it("abre o treino tocado", async () => {
    await userEvent.setup().press(screen.getByText("Saída"));
    expect(rotas.navegar).toHaveBeenCalledWith("/treinos/2026-12-29-Saída");
  });

  it("mostra só o treino do dia tocado, até um que já passou, e volta aos próximos", async () => {
    await userEvent.setup().press(dia("Terça, 15 de dezembro"));
    expect(lista().getByText("Passado")).toBeOnTheScreen();
    expect(lista().queryByText("Saída")).toBeNull();
    await tocar("Ver próximos");
    expect(lista().getByText("Saída")).toBeOnTheScreen();
  });

  it("diz o dia inteiro ao leitor de tela, com o treino, hoje e o cancelado", () => {
    expect(botao("Segunda, 21 de dezembro de 2026, hoje")).toBeOnTheScreen();
    expect(
      botao("Terça, 22 de dezembro de 2026, mostrado abaixo, treino: Bola parada"),
    ).toBeOnTheScreen();
    expect(botao("Quinta, 24 de dezembro de 2026, treino cancelado: Físico")).toBeOnTheScreen();
  });

  it("marca o cancelado com um xis e a palavra, não só com a cor", () => {
    expect(screen.getByTestId("cancelado-2026-12-24")).toBeOnTheScreen();
    expect(screen.queryByTestId("cancelado-2026-12-22")).toBeNull();
    expect(screen.getAllByText("Cancelado")).toHaveLength(1);
  });

  it("o calendário só ocupa as semanas que o mês tem", () => {
    expect(
      StyleSheet.flatten(screen.getByTestId("semanas").props.style)?.minHeight,
    ).toBeUndefined();
  });

  it("troca de mês e vira o ano, voltando aos próximos", async () => {
    await userEvent.setup().press(dia("Quarta, 23 de dezembro"));
    await tocar("Próximo mês");
    expect(screen.getByText("Janeiro de 2027")).toBeOnTheScreen();
    expect(screen.getByText("Próximos")).toBeOnTheScreen();
    expect(dia("Sexta, 1º de janeiro")).toBeOnTheScreen();
    await tocar("Mês anterior");
    await tocar("Mês anterior");
    expect(screen.getByText("Novembro de 2026")).toBeOnTheScreen();
  });

  it("todo dia tem 44 px de altura", () => {
    const { height } = StyleSheet.flatten(dia("Quarta, 23 de dezembro").props.style);
    expect(height).toBe(44);
  });
});

it("quando todos já passaram, não os chama de próximos nem de primeiro", async () => {
  await abrir(guardados(no("2026-12-15", "Passado")));
  expect(screen.getByText("Nenhum treino marcado")).toBeOnTheScreen();
  await tocar("Marcar treino");
  expect(aoMarcar).toHaveBeenCalledWith();
});

it("a meia-noite muda o hoje e tira da lista o que terminou", async () => {
  const leitura = guardados(no("2026-12-21", "Hoje"));
  await abrir(leitura, { dia: "2026-12-21", hora: "21:29" });
  expect(screen.getByText("Agora, até 21h30 · 90 min")).toBeOnTheScreen();
  await screen.rerender(
    <TelaDeTreinos
      leitura={leitura}
      agora={{ dia: "2026-12-22", hora: "00:00" }}
      aoTentar={aoTentar}
      aoMarcar={aoMarcar}
    />,
  );
  expect(screen.queryByText("Próximos")).toBeNull();
  expect(botao("Terça, 22 de dezembro de 2026, hoje")).toBeOnTheScreen();
});

describe("pelo teclado", () => {
  const noTab = () =>
    screen
      .getAllByRole("button", { name: / de 20\d\d/ })
      .filter(({ props }) => props.tabIndex === 0)
      .map(({ props }) => props.accessibilityLabel ?? props["aria-label"]);
  beforeEach(() => abrir(guardados()));

  it("o mês é uma parada só, em hoje", () => {
    expect(noTab()).toEqual(["Segunda, 21 de dezembro de 2026, hoje"]);
  });

  it.each([
    ["ArrowRight", "Terça, 22 de dezembro de 2026"],
    ["ArrowDown", "Segunda, 28 de dezembro de 2026"],
    ["ArrowUp", "Segunda, 14 de dezembro de 2026"],
    ["End", "Domingo, 27 de dezembro de 2026"],
    ["PageDown", "Quinta, 21 de janeiro de 2027"],
    ["PageUp", "Sábado, 21 de novembro de 2026"],
  ])("%s leva a %s", async (tecla, destino) => {
    expect(await teclar(dia("Segunda, 21 de dezembro"), tecla)).toBe(true);
    expect(noTab()).toEqual([destino]);
  });

  it("a seta atravessa a virada do ano", async () => {
    await teclar(dia("Segunda, 21 de dezembro"), "ArrowDown");
    await teclar(dia("Segunda, 28 de dezembro"), "ArrowDown");
    expect(screen.getByText("Janeiro de 2027")).toBeOnTheScreen();
    expect(noTab()).toEqual(["Segunda, 4 de janeiro de 2027"]);
  });

  it("o foco segue as setas, também para o outro mês", async () => {
    jest.clearAllMocks();
    await teclar(dia("Segunda, 21 de dezembro"), "ArrowRight");
    await teclar(dia("Terça, 22 de dezembro"), "PageDown");
    expect(focados()).toEqual(["Terça, 22 de dezembro de 2026", "Sexta, 22 de janeiro de 2027"]);
  });

  it("andar não escolhe, e outras teclas seguem para o navegador", async () => {
    await teclar(dia("Segunda, 21 de dezembro"), "ArrowRight");
    expect(screen.queryByText("Nenhum treino neste dia.")).toBeNull();
    expect(await teclar(dia("Terça, 22 de dezembro"), "Tab")).toBe(false);
  });
});

describe("a leitura do aparelho", () => {
  it("falhou: diz por quê e deixa tentar de novo, sem calendário vazio", async () => {
    await abrir("falhou");
    expect(screen.getByText("Seus treinos não abriram")).toBeOnTheScreen();
    expect(screen.queryByText("Nenhum treino marcado")).toBeNull();
    await tocar("Tentar de novo");
    expect(aoTentar).toHaveBeenCalled();
  });

  it("só com treinos que não abriram, não diz que não há nenhum", async () => {
    await abrir({ bons: [], danificados: ["a"], futuros: [] });
    expect(screen.queryByText("Nenhum treino marcado")).toBeNull();
    expect(screen.getByText("Próximos")).toBeOnTheScreen();
    expect(screen.getByText("1 treino não abriu")).toBeOnTheScreen();
    expect(botao("Marcar treino")).toBeOnTheScreen();
    expect(screen.queryByText("Marcar o primeiro treino")).toBeNull();
  });

  it("avisa dos que não abriram, sem esconder os outros", async () => {
    await abrir({ bons: [TREINO], danificados: ["a", "b"], futuros: ["c"] });
    expect(screen.getByText("2 treinos não abriram")).toBeOnTheScreen();
    expect(screen.getByText(/versão mais nova do app/)).toBeOnTheScreen();
    expect(lista().getByText("Bola parada")).toBeOnTheScreen();
  });
});

describe("enquanto não há o que mostrar", () => {
  it.each<[string, Leitura, Agora | null]>([
    ["enquanto lê", "lendo", SEGUNDA],
    ["na página exportada, sem relógio", guardados(), null],
  ])("não diz que está vazio %s", async (_, leitura, agora) => {
    await abrir(leitura, agora);
    expect(screen.queryByText("Nenhum treino marcado")).toBeNull();
    expect(await screen.findByText("Abrindo os treinos…")).toBeOnTheScreen();
  });
});
