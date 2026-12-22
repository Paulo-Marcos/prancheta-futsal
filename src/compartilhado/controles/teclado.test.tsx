import { fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import { Chips } from "./Chips";
import { SeletorDePosicao } from "./SeletorDePosicao";
import { useOpcoesPorTeclado } from "./useOpcoesPorTeclado";

const aoEscolher = jest.fn();
beforeEach(() => aoEscolher.mockClear());

const opcao = (name: string) => screen.getByRole("radio", { name });
async function teclar(name: string, key: string) {
  const preventDefault = jest.fn();
  await fireEvent(opcao(name), "keyDown", { nativeEvent: { key }, preventDefault });
  return preventDefault;
}

describe.each([
  [
    "Chips",
    () => (
      <Chips
        rotulo="Variante"
        opcoes={["A", "B", "C"].map((valor) => ({ valor, nome: valor }))}
        escolhida="A"
        aoEscolher={aoEscolher}
      />
    ),
    { nomes: ["A", "B", "C"], valores: ["A", "B", "C"] },
  ],
  [
    "Eu sou",
    () => <SeletorDePosicao escolhida="F" aoEscolher={aoEscolher} />,
    { nomes: ["Fixo", "Ala direita", "Pivô"], valores: ["F", "D", "P"] },
  ],
] as const)("%s pelo teclado", (_, desenhar, { nomes, valores }) => {
  beforeEach(() => render(desenhar()));

  it.each(["ArrowRight", "ArrowDown"])("%s escolhe a próxima", async (tecla) => {
    const naoRolar = await teclar(nomes[0], tecla);
    expect(aoEscolher).toHaveBeenCalledWith(valores[1]);
    expect(naoRolar).toHaveBeenCalled();
  });

  it.each(["ArrowLeft", "ArrowUp"])("%s dá a volta até a última", async (tecla) => {
    await teclar(nomes[0], tecla);
    expect(aoEscolher).toHaveBeenCalledWith(valores[2]);
  });

  it("Espaço escolhe a que está em foco, sem rolar a página", async () => {
    const naoRolar = await teclar(nomes[1], " ");
    expect(aoEscolher).toHaveBeenCalledWith(valores[1]);
    expect(naoRolar).toHaveBeenCalled();
  });

  it("deixa as outras teclas para o navegador", async () => {
    const naoRolar = await teclar(nomes[0], "Tab");
    expect(aoEscolher).not.toHaveBeenCalled();
    expect(naoRolar).not.toHaveBeenCalled();
  });
});

it.each([
  ["B", [-1, 0, -1]],
  [null, [0, -1, -1]],
])("com %s marcada, o Tab para uma vez só no grupo", async (escolhido, paradas) => {
  const valores = ["A", "B", "C"];
  const { result } = await renderHook(() =>
    useOpcoesPorTeclado({ valores, escolhido, aoEscolher }),
  );
  expect(valores.map((_, i) => result.current(i).tabIndex)).toEqual(paradas);
});

it("a seta leva o foco junto com a escolha", async () => {
  const { result } = await renderHook(() =>
    useOpcoesPorTeclado({ valores: ["A", "B", "C"], escolhido: "A", aoEscolher }),
  );
  const focos = ["A", "B", "C"].map((_, i) => {
    const focus = jest.fn();
    result.current(i).ref({ focus } as never);
    return focus;
  });
  const evento = { nativeEvent: { key: "ArrowRight" }, preventDefault: jest.fn() };
  result.current(0).onKeyDown(evento as never);
  expect(focos.map((focus) => focus.mock.calls.length)).toEqual([0, 1, 0]);
});
