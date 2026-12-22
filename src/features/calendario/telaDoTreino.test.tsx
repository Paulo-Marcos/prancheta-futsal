import { render, screen, userEvent } from "@testing-library/react-native";
import { cancelarTreino, type Treino } from "@/dominio/treino/treino";
import { rotas, saida, TATICAS, tentarSair, tocar, TREINO } from "./calendarioDeTeste";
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
const aoGuardar = jest.fn<Promise<boolean>, [Treino]>();
const aoCopiar = jest.fn<Promise<boolean>, [string]>();
const abrir = (treino: Treino, taticas = TATICAS) =>
  render(
    <TelaDoTreino
      treino={treino}
      hoje="2026-12-21"
      treinos={[treino]}
      taticas={taticas}
      enderecar={({ tatica, variante }) => `/tatica/${tatica.id}?variante=${variante.id}`}
      aoAbrirTatica={aoAbrirTatica}
      aoEditar={aoEditar}
      aoGuardar={aoGuardar}
      aoCopiar={aoCopiar}
    />,
  );

beforeEach(() => {
  jest.clearAllMocks();
  aoGuardar.mockResolvedValue(true);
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
    expect(aoGuardar).toHaveBeenCalledWith({ ...TREINO, cancelado: true });
  });

  it("cancelado diz que está, e reativar o devolve como era", async () => {
    await abrir(cancelarTreino(TREINO));
    expect(screen.getByText("Cancelado")).toBeOnTheScreen();
    await tocar("Reativar treino");
    expect(aoGuardar).toHaveBeenCalledWith(TREINO);
    await tocar("Opções do treino");
    expect(screen.queryByRole("button", { name: /^Cancelar treino/ })).toBeNull();
  });

  it("avisa quando o aparelho não guarda o cancelamento nem a cópia", async () => {
    aoGuardar.mockResolvedValue(false);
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
