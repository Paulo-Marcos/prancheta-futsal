import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { ScrollView, StyleSheet } from "react-native";
import { cancelarTreino, type Treino } from "@/dominio/treino/treino";
import {
  botao,
  rotas,
  saida,
  TATICAS,
  tentarSair,
  tocar,
  tocarNoEco,
  TREINO,
} from "./calendarioDeTeste";
import { TelaDoTreino } from "./TelaDoTreino";
import { TreinoGuardado } from "./TreinoGuardado";
import type { Leitura } from "./useTreinosGuardados";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./calendarioDeTeste")>("./calendarioDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const aoAbrirTatica = jest.fn();
const aoEditar = jest.fn();
const aoMudar = jest.fn<Promise<boolean>, [(guardado: Treino) => Treino]>();
const aoCopiar = jest.fn<Promise<boolean>, [string]>();
const tela = (treino: Treino, taticas = TATICAS, recemCopiado = false) => (
  <TelaDoTreino
    recemCopiado={recemCopiado}
    treino={treino}
    hoje="2026-12-21"
    treinos={[treino]}
    taticas={taticas}
    enderecar={({ tatica, variante }) => `/tatica/${tatica.id}?variante=${variante.id}`}
    aoAbrirTatica={aoAbrirTatica}
    aoEditar={aoEditar}
    aoMudar={aoMudar}
    aoCopiar={aoCopiar}
  />
);
const abrir = (treino: Treino, taticas = TATICAS) => render(tela(treino, taticas));

beforeEach(() => {
  jest.clearAllMocks();
  aoMudar.mockResolvedValue(true);
  aoCopiar.mockResolvedValue(true);
});

describe("o treino", () => {
  it("diz o foco, quando, onde e o roteiro com a soma", async () => {
    await abrir({ ...TREINO, objetivo: "Sair do bloqueio" });
    for (const texto of [
      "Terça, 22 de dezembro",
      "Bola parada",
      "Sair do bloqueio",
      "20h às 21h30",
      "Ginásio do bairro",
      "45 de 90 min",
      "Tática · Na ala",
    ]) {
      expect(screen.getByText(texto)).toBeOnTheScreen();
    }
  });

  it("diz que termina no dia seguinte", async () => {
    await abrir({ ...TREINO, comeca: "23:00", termina: "00:30" });
    expect(screen.getByText("23h às 0h30 do dia seguinte")).toBeOnTheScreen();
  });

  it("abre a tática do roteiro na variante certa", async () => {
    await abrir(TREINO);
    await userEvent.setup().press(screen.getByText("Tática · Na ala"));
    expect(rotas.navegar).toHaveBeenCalledWith("/tatica/roda?variante=variante-2");
  });

  it("estudar abre a primeira tática que ainda existe", async () => {
    await abrir(TREINO, [TATICAS[1]!]);
    expect(screen.getByText("Indisponível · Na ala")).toBeOnTheScreen();
    await tocar("Estudar antes do treino");
    expect(aoAbrirTatica).toHaveBeenCalledWith({
      tatica: TATICAS[1],
      variante: TATICAS[1]!.variantes[0],
    });
  });

  it("sem nenhuma tática para abrir, não promete estudo", async () => {
    await abrir(TREINO, []);
    expect(screen.queryByText("Estudar antes do treino")).toBeNull();
    expect(screen.getByText("Roda")).toBeOnTheScreen();
  });

  it("roteiro vazio leva direto a montá-lo", async () => {
    await abrir({ ...TREINO, roteiro: [] });
    await tocar("Montar o roteiro");
    expect(aoEditar).toHaveBeenCalledWith("roteiro");
  });
});

describe("textos compridos", () => {
  const OBJETIVO = "Sair do bloqueio na hora certa, sem adiantar a corrida. ".repeat(2).trim();
  const FOCO = "Transição ofensiva com superioridade numérica pela ala";
  const linhas = (texto: string) => screen.getByText(texto).props.numberOfLines;
  /** O que o aparelho mede: quanto sobra para o roteiro e quanto ele ocupa. */
  async function medir(area: number, conteudo: number) {
    const roteiro = screen.getByTestId("roteiro-do-treino");
    await fireEvent(roteiro, "layout", { nativeEvent: { layout: { height: area } } });
    await fireEvent(roteiro, "contentSizeChange", 320, conteudo);
  }

  it("faltando lugar já ao abrir, nasce cortada, sem esperar os avisos de medida", async () => {
    // O que o navegador responde antes de pintar.
    const tamanhos = { clientHeight: 120, scrollHeight: 200 };
    Object.assign(ScrollView.prototype, tamanhos);
    await abrir({ ...TREINO, foco: FOCO, objetivo: OBJETIVO });
    for (const nome in tamanhos) Reflect.deleteProperty(ScrollView.prototype, nome);
    expect([linhas(FOCO), linhas(OBJETIVO)]).toEqual([2, 2]);
  });

  it("sem medida nenhuma, mostra tudo", async () => {
    await abrir({ ...TREINO, foco: FOCO, objetivo: OBJETIVO });
    expect([linhas(FOCO), linhas(OBJETIVO)]).toEqual([undefined, undefined]);
  });

  it("havendo lugar para o roteiro, aparecem inteiros e não há o que abrir", async () => {
    await abrir({ ...TREINO, foco: FOCO, objetivo: OBJETIVO });
    await medir(200, 200);
    // Escondida atrás de outra tela, mede zero: não é falta de lugar.
    await medir(0, 200);
    expect([linhas(FOCO), linhas(OBJETIVO)]).toEqual([undefined, undefined]);
    expect(screen.getByRole("heading", { name: FOCO })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: FOCO })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Objetivo/ })).toBeNull();
  });

  it.each([
    ["sem objetivo", undefined],
    ["com objetivo curto", "Sair do bloqueio"],
  ])("foco comprido cortado se lê inteiro ao tocar, %s", async (_, objetivo) => {
    await abrir({ ...TREINO, foco: FOCO, objetivo });
    await medir(120, 200);
    expect(linhas(FOCO)).toBe(2);
    expect(botao(FOCO)).toBeCollapsed();
    await tocar(FOCO);
    expect(linhas(FOCO)).toBeUndefined();
    expect(botao(FOCO)).toBeExpanded();
    await tocar(FOCO);
    expect(linhas(FOCO)).toBe(2);
  });

  it("com o selo de cancelado ao lado, um foco menor já se corta", async () => {
    const foco = "Saída contra a pressão alta";
    await abrir(cancelarTreino({ ...TREINO, foco }));
    await medir(120, 200);
    expect(botao(foco)).toBeCollapsed();
  });

  it("faltando lugar, foco e objetivo param em duas linhas, e tocar mostra os dois", async () => {
    await abrir({ ...TREINO, objetivo: OBJETIVO });
    await medir(120, 200);
    expect([linhas("Bola parada"), linhas(OBJETIVO)]).toEqual([2, 2]);
    // O leitor de tela lê o objetivo inteiro, aberto ou não.
    const objetivo = botao(`Objetivo: ${OBJETIVO}`);
    expect(objetivo).toBeCollapsed();
    await tocar(`Objetivo: ${OBJETIVO}`);
    expect([linhas("Bola parada"), linhas(OBJETIVO)]).toEqual([undefined, undefined]);
    expect(botao(`Objetivo: ${OBJETIVO}`)).toBeExpanded();
  });

  it("objetivo curto em várias linhas também para em duas", async () => {
    await abrir({ ...TREINO, objetivo: "Um\nDois\nTrês" });
    await medir(120, 200);
    expect(botao(/^Objetivo: Um/)).toBeCollapsed();
  });

  it("objetivo curto não vira botão", async () => {
    await abrir({ ...TREINO, objetivo: "Sair do bloqueio" });
    await medir(120, 200);
    expect(screen.queryByRole("button", { name: /^Objetivo/ })).toBeNull();
  });

  it("três algarismos de minutos cabem na coluna, que cresce se precisar", async () => {
    await abrir({ ...TREINO, roteiro: [{ ...TREINO.roteiro[0]!, minutos: 180 }] });
    const { width, minWidth } = StyleSheet.flatten(screen.getByText("180 min").props.style);
    expect(width).toBeUndefined();
    expect(minWidth).toBe(62);
  });
});

it("diz o ano quando o treino não é deste", async () => {
  await abrir({ ...TREINO, dia: "2027-01-05" });
  expect(screen.getByText("Terça, 5 de janeiro de 2027")).toBeOnTheScreen();
});

describe("as opções", () => {
  it("editar abre os dados", async () => {
    await abrir(TREINO);
    await tocar("Opções do treino");
    await tocar("Editar treino");
    expect(aoEditar).toHaveBeenCalledWith("dados");
  });

  it("voltar com elas abertas só as fecha", async () => {
    await abrir(TREINO);
    expect(saida.segura).toBe(false);
    await tocar("Opções do treino");
    expect(saida.segura).toBe(true);
    await tentarSair();
    expect(screen.queryByText("Editar treino")).toBeNull();
    expect(saida.segura).toBe(false);
  });

  it("copiar só copia depois de escolher o dia e confirmar", async () => {
    await abrir(TREINO);
    await tocar("Opções do treino");
    await tocar(/^Copiar para outro dia/);
    expect(screen.getByText("O roteiro, a hora e o local vão junto.")).toBeOnTheScreen();
    await tocar(/^Terça, 29 de dezembro/);
    expect(aoCopiar).not.toHaveBeenCalled();
    await tocar("Copiar para 29 de dezembro");
    expect(aoCopiar).toHaveBeenCalledWith("2026-12-29");
  });

  it("cancelar guarda o treino como cancelado, sem apagar nada", async () => {
    await abrir(TREINO);
    await tocar("Opções do treino");
    await tocar(/^Cancelar treino/);
    expect(aoMudar.mock.lastCall![0](TREINO)).toEqual({ ...TREINO, cancelado: true });
  });

  it("cancelado diz que está, e reativar o devolve como era", async () => {
    await abrir(cancelarTreino(TREINO));
    expect(screen.getByText("Cancelado")).toBeOnTheScreen();
    await tocar("Reativar treino");
    expect(aoMudar.mock.lastCall![0](cancelarTreino(TREINO))).toEqual(TREINO);
    await tocar("Opções do treino");
    expect(screen.queryByRole("button", { name: /^Cancelar treino/ })).toBeNull();
  });

  it("avisa quando o aparelho não guarda o cancelamento nem a cópia", async () => {
    aoMudar.mockResolvedValue(false);
    aoCopiar.mockResolvedValue(false);
    await abrir(TREINO);
    await tocar("Opções do treino");
    await tocar(/^Cancelar treino/);
    expect(screen.getByRole("alert")).toHaveTextContent(/não guardou/);
    await tocar(/^Copiar para outro dia/);
    expect(screen.queryByRole("alert")).toBeNull();
    await tocar(/^Terça, 29 de dezembro/);
    await tocar("Copiar para 29 de dezembro");
    expect(screen.getByRole("alert")).toHaveTextContent(/não guardou/);
  });

  it("avisa também quando o aparelho não guarda a reativação", async () => {
    aoMudar.mockResolvedValue(false);
    await abrir(cancelarTreino(TREINO));
    await tocar("Reativar treino");
    expect(screen.getByRole("alert")).toHaveTextContent(/não guardou/);
    expect(screen.getByText("Cancelado")).toBeOnTheScreen();
  });

  it("só manda liberar espaço quando é isso que falta", async () => {
    const cheio = Object.assign(new Error("cheio"), { name: "QuotaExceededError" });
    aoMudar.mockRejectedValueOnce(cheio).mockResolvedValueOnce(false);
    aoCopiar.mockRejectedValueOnce(cheio).mockResolvedValueOnce(false);
    await abrir(cancelarTreino(TREINO));
    await tocar("Reativar treino");
    expect(screen.getByRole("alert")).toHaveTextContent(/Libere espaço/);
    await tocar("Reativar treino");
    expect(screen.getByRole("alert")).toHaveTextContent("O aparelho não guardou. Tente de novo.");
    await tocar("Copiar para outro dia");
    await tocar(/^Terça, 29 de dezembro/);
    await tocar("Copiar para 29 de dezembro");
    expect(screen.getByRole("alert")).toHaveTextContent(/Libere espaço/);
    expect(screen.queryByText(/vão junto/)).toBeNull();
    await tocar("Copiar para 29 de dezembro");
    expect(screen.getByRole("alert")).toHaveTextContent("O aparelho não guardou. Tente de novo.");
  });

  it("na folha, o calendário tem a altura de seis semanas em todo mês", async () => {
    await abrir({ ...TREINO, dia: "2027-02-02" });
    await tocar("Opções do treino");
    await tocar(/^Copiar para outro dia/);
    const altura = () => StyleSheet.flatten(screen.getByTestId("semanas").props.style).minHeight;
    // Fevereiro de 2027 tem quatro semanas; agosto, seis.
    expect(altura()).toBe(6 * 44);
    for (let i = 0; i < 6; i++) await tocar("Próximo mês");
    expect(screen.getByTestId("semanas").children).toHaveLength(6);
    expect(altura()).toBe(6 * 44);
  });

  it("o dia da cópia se diz escolhido: nada aparece abaixo dele", async () => {
    await abrir(TREINO);
    await tocar("Opções do treino");
    await tocar(/^Copiar para outro dia/);
    await tocar(/^Terça, 29 de dezembro/);
    expect(botao("Terça, 29 de dezembro de 2026, escolhido")).toBeOnTheScreen();
  });
});

describe("num toque duplo, o segundo não aciona o que apareceu embaixo dele", () => {
  const abrirCom = async (treino: Treino) => {
    const { rerender } = await abrir(treino);
    return (novo: Treino) => rerender(tela(novo));
  };

  it("abrir a cópia não estuda", async () => {
    await render(tela(TREINO, TATICAS, true));
    await tocarNoEco("Estudar antes do treino");
    await fireEvent.press(screen.getByText("Tática · Na ala"));
    expect(aoAbrirTatica).not.toHaveBeenCalled();
    expect(rotas.navegar).not.toHaveBeenCalled();
  });

  it("cancelar não abre a tática, nem reativa", async () => {
    const redesenhar = await abrirCom(TREINO);
    await tocar("Opções do treino");
    await tocar(/^Cancelar treino/);
    await redesenhar(cancelarTreino(TREINO));
    await fireEvent.press(screen.getByText("Tática · Na ala"));
    await tocarNoEco("Reativar treino");
    await tocarNoEco("Copiar para outro dia");
    expect(rotas.navegar).not.toHaveBeenCalled();
    expect(aoMudar).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("O roteiro, a hora e o local vão junto.")).toBeNull();
  });

  it("reativar não estuda", async () => {
    const redesenhar = await abrirCom(cancelarTreino(TREINO));
    await tocar("Reativar treino");
    await redesenhar(TREINO);
    await tocarNoEco("Estudar antes do treino");
    expect(aoAbrirTatica).not.toHaveBeenCalled();
  });

  it("copiar copia uma vez só, e abrir a folha não a fecha", async () => {
    let guardar = (_: boolean) => {};
    aoCopiar.mockReturnValue(new Promise((resolver) => (guardar = resolver)));
    await abrir(cancelarTreino(TREINO));
    await tocar("Copiar para outro dia");
    await tocarNoEco("Cancelar");
    await tocar(/^Terça, 29 de dezembro/);
    const copiar = botao("Copiar para 29 de dezembro");
    await act(() => {
      copiar.props.onClick({});
      copiar.props.onClick({});
    });
    await tocarNoEco("Copiar para 29 de dezembro");
    expect(aoCopiar).toHaveBeenCalledTimes(1);
    await act(async () => guardar(true));
    await tocarNoEco("Reativar treino");
    expect(aoMudar).not.toHaveBeenCalled();
  });
});

describe("treino que não abre", () => {
  const vazio = { bons: [], danificados: [], futuros: [] };
  it.each<[string, Leitura, RegExp]>([
    ["não está no aparelho", vazio, /não está aqui/],
    ["está danificado", { ...vazio, danificados: ["t1"] }, /não abriu/],
    ["é de versão futura", { ...vazio, futuros: ["t1"] }, /versão mais nova/],
    ["o aparelho não leu", "falhou", /não abriram/],
  ])("%s: diz por quê", async (_, leitura, texto) => {
    const children = jest.fn(() => null);
    await render(
      <TreinoGuardado id="t1" leitura={leitura} aoTentar={jest.fn()}>
        {children}
      </TreinoGuardado>,
    );
    expect(screen.getAllByText(texto).length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Voltar para Treinos")).toBeOnTheScreen();
    expect(children).not.toHaveBeenCalled();
  });
});
