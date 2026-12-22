import AsyncStorage from "@react-native-async-storage/async-storage";
import { escreverLink, lerLink } from "@/dominio/link/link";
import { procurarRecebida } from "@/dominio/link/recebida";
import { criarTatica } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import { agruparTipos } from "@/dominio/tatica/tipos";
import { faltaEspaco } from "./memoria";
import { sortearId, taticasNoAparelho } from "./taticas";

const tatica = (id: string): Tatica =>
  criarTatica({ id, nome: `Tática ${id}`, tipo: "Defesa", formacao: "2-2" });

beforeEach(() => AsyncStorage.clear());
afterEach(() => jest.restoreAllMocks());

it("devolve as guardadas, da mais nova para a mais antiga", async () => {
  expect(await taticasNoAparelho.ler()).toEqual({
    taticas: [],
    danificadas: [],
    futuras: [],
    tipos: [],
  });
  expect(await taticasNoAparelho.guardar(tatica("m1"))).toBe(true);
  expect(await taticasNoAparelho.guardar(tatica("m2"))).toBe(true);
  expect(await taticasNoAparelho.ler()).toEqual({
    taticas: [tatica("m2"), tatica("m1")],
    danificadas: [],
    futuras: [],
    tipos: [],
  });
});

it("guardar de novo substitui a mesma tática", async () => {
  await taticasNoAparelho.guardar(tatica("m1"));
  await taticasNoAparelho.guardar({ ...tatica("m1"), nome: "Outro nome" });
  const { taticas } = await taticasNoAparelho.ler();
  expect(taticas.map(({ nome }) => nome)).toEqual(["Outro nome"]);
});

it.each([
  ["texto que não é JSON", "{quebrado"],
  ["desenho com peça fora da quadra", JSON.stringify(comPecaFora())],
  ["tática guardada com o id de outra", JSON.stringify(tatica("m9"))],
])("separa a danificada, sem apagar nem derrubar as outras: %s", async (_, valor) => {
  await taticasNoAparelho.guardar(tatica("m1"));
  await AsyncStorage.setItem("prancheta:tatica:m2", valor);
  await AsyncStorage.setItem("prancheta:posicao", "E");
  const { taticas, danificadas } = await taticasNoAparelho.ler();
  expect(taticas.map(({ id }) => id)).toEqual(["m1"]);
  expect(danificadas).toEqual(["m2"]);
  expect(await AsyncStorage.getItem("prancheta:tatica:m2")).toBe(valor);
});

it("não chama de danificada a que veio de um app mais novo", async () => {
  const [variante] = tatica("m2").variantes;
  const desenho = { ...variante.desenho, versao: 2 };
  const valor = JSON.stringify({ ...tatica("m2"), variantes: [{ ...variante, desenho }] });
  await AsyncStorage.setItem("prancheta:tatica:m2", valor);
  await AsyncStorage.setItem("prancheta:tatica:m3", valor.replace('"versao":2', '"versao":0'));
  const { danificadas, futuras } = await taticasNoAparelho.ler();
  expect(futuras).toEqual(["m2"]);
  expect(danificadas).toEqual(["m3"]);
  expect(await AsyncStorage.getItem("prancheta:tatica:m2")).toBe(valor);
});

it("avisa que não guardou quando o aparelho recusa ou está cheio", async () => {
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("QuotaExceededError"));
  expect(await taticasNoAparelho.guardar(tatica("m1"))).toBe(false);
});

it.each(["QuotaExceededError", "NS_ERROR_DOM_QUOTA_REACHED"])(
  "conta à tela quando o que falta é espaço: %s",
  async (name) => {
    const cheio = Object.assign(new Error("cheio"), { name });
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(cheio).mockRejectedValueOnce(cheio);
    await expect(taticasNoAparelho.guardar(tatica("m1"))).rejects.toBe(cheio);
    await expect(taticasNoAparelho.guardarTipo("Quadrante")).rejects.toBe(cheio);
    expect(faltaEspaco(cheio)).toBe(true);
    expect(faltaEspaco(new Error("bloqueado"))).toBe(false);
  },
);

it("não guarda o que não conseguiria ler depois", async () => {
  expect(await taticasNoAparelho.guardar(comPecaFora())).toBe(false);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
});

it("falha, em vez de dizer que não há táticas, quando o aparelho não deixa ler", async () => {
  jest.mocked(AsyncStorage.getAllKeys).mockRejectedValueOnce(new Error("bloqueado"));
  await expect(taticasNoAparelho.ler()).rejects.toThrow("bloqueado");
});

it("guarda cada tipo criado sem mexer nos outros, e ignora o que não é tipo", async () => {
  expect(await taticasNoAparelho.guardarTipo("Contra-ataque")).toBe(true);
  expect(await taticasNoAparelho.guardarTipo("Quadrante")).toBe(true);
  expect(await taticasNoAparelho.guardarTipo(" ")).toBe(false);
  await AsyncStorage.setItem("prancheta:tipo:ruim", "a".repeat(41));
  const { tipos, danificadas } = await taticasNoAparelho.ler();
  expect([...tipos].sort()).toEqual(["Contra-ataque", "Quadrante"]);
  expect(danificadas).toEqual([]);
});

/** Colar o nome de uma conversa traz estas marcas junto, e o app já guardou tática assim. */
describe("tática antiga com o que não se vê nos textos", () => {
  const nova = tatica("m1");
  const [variante] = nova.variantes;
  const comNomes = (nome: string, tipo = nome, dela = nome): Tatica => ({
    ...nova,
    nome,
    tipo,
    variantes: [{ ...variante, nome: dela }],
  });

  it.each([
    ["marca no começo", "\u200e Saída nossa", "Saída nossa", "Saída nossa", "Saída nossa"],
    ["marca no meio", "Saída \u2066 nossa", "Saída nossa", "Saída nossa", "Saída nossa"],
    ["marca no fim", "Saída nossa \u200f", "Saída nossa", "Saída nossa", "Saída nossa"],
    ["controles", "\u0007Saída\u0000 nossa\u001b", "Saída nossa", "Saída nossa", "Saída nossa"],
    ["só marca", "\u200e", "Sem nome", "Sem tipo", "Principal"],
    ["só espaço de largura zero", "\u200b\u200b", "Sem nome", "Sem tipo", "Principal"],
  ])(
    "%s: abre como está, compartilha e, ao salvar, sai limpa",
    async (_, sujo, nome, tipo, dela) => {
      const antiga = comNomes(sujo);
      const limpa = comNomes(nome, tipo, dela);
      await AsyncStorage.setItem("prancheta:tatica:m1", JSON.stringify(antiga));
      expect(await taticasNoAparelho.ler()).toMatchObject({ taticas: [antiga], danificadas: [] });

      const recebida = lerLink(escreverLink(antiga).split("#")[1]!);
      expect(recebida).toEqual({ tatica: limpa });
      expect(procurarRecebida(limpa, [antiga])).toEqual({ id: "m1", igual: true });

      expect(await taticasNoAparelho.guardar(antiga)).toBe(true);
      expect((await taticasNoAparelho.ler()).taticas).toEqual([limpa]);
    },
  );

  it("o tipo criado assim continua na escolha, e um novo é guardado limpo", async () => {
    await AsyncStorage.setItem("prancheta:tipo:antigo", "\u200e Antigo");
    expect(await taticasNoAparelho.guardarTipo("\u200e Saída \u2066 nossa")).toBe(true);
    expect(await taticasNoAparelho.guardarTipo("\u200b")).toBe(false);
    const { tipos } = await taticasNoAparelho.ler();
    expect([...tipos].sort()).toEqual(["Saída nossa", "\u200e Antigo"]);
    expect(agruparTipos(tipos).at(-1)!.tipos).toEqual(["Antigo", "Saída nossa"]);
  });
});

it("pede ao navegador para não apagar as táticas sozinho", async () => {
  const persist = jest.fn().mockResolvedValue(true);
  Object.defineProperty(navigator, "storage", { configurable: true, value: { persist } });
  await taticasNoAparelho.guardar(tatica("m1"));
  expect(persist).toHaveBeenCalledTimes(1);
  persist.mockRejectedValue(new Error("recusado"));
  expect(await taticasNoAparelho.guardar(tatica("m1"))).toBe(true);
  Reflect.deleteProperty(navigator, "storage");
});

it("sorteia ids diferentes, que servem de endereço e ordenam por criação", () => {
  jest.spyOn(Date, "now").mockReturnValueOnce(1_800_000_000_000).mockReturnValue(1_800_000_000_001);
  const [antes, depois] = [sortearId(), sortearId()];
  expect(antes).toMatch(/^[a-z0-9-]+$/);
  expect(antes < depois).toBe(true);
  expect(new Set(Array.from({ length: 200 }, sortearId)).size).toBe(200);
});

function comPecaFora(): Tatica {
  const boa = tatica("m2");
  const [variante] = boa.variantes;
  const pecas = { ...variante.desenho.inicio.pecas, P: [90, 1] as const };
  const desenho = { ...variante.desenho, inicio: { ...variante.desenho.inicio, pecas } };
  return { ...boa, variantes: [{ ...variante, desenho }] };
}
