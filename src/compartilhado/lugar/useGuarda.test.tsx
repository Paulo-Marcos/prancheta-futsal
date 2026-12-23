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
  const guardado = await AsyncStorage.getItem("prancheta:equipe:rascunho:leoes:tatica:a1");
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
