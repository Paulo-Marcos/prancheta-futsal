import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, renderHook } from "@testing-library/react-native";
import type { Tatica } from "@/dominio/tatica/tatica";
import { criarTatica } from "@/dominio/tatica/criar";
import type { Lugar } from "@/infraestrutura/equipe/lerDoLugar";
import { buscarPacote } from "./pacote";
import { useGuarda } from "./useGuarda";

const TATICA = criarTatica({ id: "a1", nome: "Saída", tipo: "Rotação", formacao: "3-1" });
const lugar = (mudanca: Partial<Lugar> = {}): Lugar => ({
  equipes: [],
  equipe: { id: "leoes", nome: "Leões", meuPapel: "editor", membros: [] },
  pessoaId: "eu",
  noCelular: 0,
  haOQueLevar: false,
  falha: null,
  semCopia: false,
  rascunhos: [],
  revisoes: new Map([["a1", "r1"]]),
  estudos: new Map(),
  ...mudanca,
});
const guardarNoLugar = jest.fn();
const montar = async (onde: Lugar | null) =>
  (await renderHook(() => useGuarda<Tatica>({ tipo: "tatica", lugar: onde, guardarNoLugar })))
    .result.current;

beforeEach(async () => {
  await buscarPacote();
  await AsyncStorage.clear();
  guardarNoLugar.mockReset().mockResolvedValue({ revisao: "r2" });
});

it("a segunda gravação parte do que a primeira gravou, e não entra em conflito com ela", async () => {
  const { guardar } = await montar(lugar());
  await act(async () => void (await guardar(TATICA)));
  await act(async () => void (await guardar(TATICA)));
  expect(guardarNoLugar.mock.calls.map(([, revisao]) => revisao)).toEqual(["r1", "r2"]);
});

it("o rascunho retomado parte de onde ele nasceu, e não do que a equipe tem agora", async () => {
  const antigo = { tipo: "tatica", registro: TATICA, revisao: "r0", pronto: true } as const;
  const { guardar, rascunhoDe } = await montar(lugar({ rascunhos: [antigo] }));
  await rascunhoDe("a1")!.guardar(TATICA);
  const guardado = await AsyncStorage.getItem("prancheta:equipe:rascunho:leoes:eu:tatica:a1");
  expect(JSON.parse(guardado!)).toMatchObject({ revisao: "r0", pronto: false });
  await guardar(TATICA);
  expect(guardarNoLugar).toHaveBeenCalledWith(TATICA, "r0");
});

it("no celular não há rascunho nem revisão", async () => {
  const { guardar, rascunhoDe } = await montar(null);
  expect(rascunhoDe("a1")).toBeUndefined();
  await guardar(TATICA);
  expect(guardarNoLugar).toHaveBeenCalledWith(TATICA, null);
});

describe("largar a edição", () => {
  const CHAVE = "prancheta:equipe:rascunho:leoes:eu:tatica:a1";
  const DE_ANTES = { tipo: "tatica", registro: TATICA, revisao: "r0", pronto: true } as const;
  const daOutraAba = (nome: string) =>
    AsyncStorage.setItem(
      CHAVE,
      JSON.stringify({ ...DE_ANTES, registro: { ...TATICA, nome }, aba: "outra" }),
    );

  it("apaga o que esta aba guardou", async () => {
    const guarda = (await montar(lugar())).rascunhoDe("a1")!;
    await guarda.guardar(TATICA);
    await guarda.descartar();
    expect(await AsyncStorage.getItem(CHAVE)).toBeNull();
  });

  it("não apaga o que outra aba guardou na mesma tática", async () => {
    const guarda = (await montar(lugar())).rascunhoDe("a1")!;
    await guarda.guardar(TATICA);
    await daOutraAba("Da outra aba");
    await guarda.descartar();
    expect(await AsyncStorage.getItem(CHAVE)).toContain("Da outra aba");
  });

  it("apaga o que já havia quando ela abriu, se ninguém mexeu nele desde então", async () => {
    await daOutraAba(TATICA.nome);
    const guarda = (await montar(lugar({ rascunhos: [DE_ANTES] }))).rascunhoDe("a1")!;
    await guarda.descartar();
    expect(await AsyncStorage.getItem(CHAVE)).toBeNull();
    await daOutraAba("Mexeu depois");
    await guarda.descartar();
    expect(await AsyncStorage.getItem(CHAVE)).toContain("Mexeu depois");
  });
});
