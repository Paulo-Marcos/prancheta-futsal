import AsyncStorage from "@react-native-async-storage/async-storage";
import { criarTatica } from "@/dominio/tatica/criar";
import { bancoDe } from "./cliente";
import { criarConteudo } from "./conteudo";
import { estaSemSinal } from "./navegador";
import { servidor } from "./servidor";

/** O cliente de verdade, com a rede de mentira: em nome de quem cada pedido sai. */
jest.mock("./configuracao", () => ({
  ENDERECO_DO_BANCO: "https://banco.test",
  CHAVE_PUBLICA: "chave-publica",
}));

jest.mock("./navegador", () => ({ estaSemSinal: jest.fn(() => false), irPara: jest.fn() }));

const TATICA = criarTatica({ id: "a1", nome: "Saída", tipo: "Rotação", formacao: "3-1" });
const rede = jest.fn<Promise<Response>, [URL | string, RequestInit]>();
let entradas = 0;
const entrar = (id: string, validade = 3600) =>
  AsyncStorage.setItem(
    "prancheta:equipe:sessao",
    JSON.stringify({
      access_token: `chave-de-${id}`,
      refresh_token: `renovar-${++entradas}`,
      token_type: "bearer",
      expires_in: validade,
      expires_at: Math.floor(Date.now() / 1000) + validade,
      user: { id },
    }),
  );
const apagar = () => criarConteudo(bancoDe("dani")).apagarTatica("leoes", "a1", "r1");
const chaves = () =>
  rede.mock.calls.map(([, { headers }]) => new Headers(headers).get("Authorization"));

beforeEach(async () => {
  await AsyncStorage.clear();
  rede.mockReset().mockImplementation(async () => new Response("null", { status: 200 }));
  global.fetch = rede as unknown as typeof fetch;
});

it("o pedido sai com a chave da pessoa que a tela mostra", async () => {
  await entrar("dani");
  expect(await apagar()).toEqual({ valor: null });
  expect(chaves()).toEqual(["Bearer chave-de-dani"]);
});

it("outra pessoa entrou: nada sai, nem com a chave dela", async () => {
  await entrar("edi");
  expect(await apagar()).toEqual({ falha: "outra_conta" });
  expect(rede).not.toHaveBeenCalled();
});

it("outra pessoa entra entre a conferência e o envio: vai com a chave de quem se conferiu", async () => {
  await entrar("dani");
  const ler = AsyncStorage.getItem;
  jest.spyOn(AsyncStorage, "getItem").mockImplementationOnce(async (chave) => {
    const daDani = await ler(chave);
    await entrar("edi");
    return daDani;
  });
  expect(await apagar()).toEqual({ valor: null });
  expect(chaves()).toEqual(["Bearer chave-de-dani"]);
  // E o próximo já não sai.
  expect(await apagar()).toEqual({ falha: "outra_conta" });
  expect(rede).toHaveBeenCalledTimes(1);
});

it("ninguém dentro: pede para entrar de novo, sem ir ao banco como alguém de fora", async () => {
  expect(await apagar()).toEqual({ falha: "entre_de_novo" });
  expect(rede).not.toHaveBeenCalled();
});

it("a sessão venceu e não há rede para renovar: é a internet, e não outra conta", async () => {
  await entrar("dani", -10);
  rede.mockRejectedValue(new TypeError("Failed to fetch"));
  jest.mocked(estaSemSinal).mockReturnValueOnce(true);
  expect(await apagar()).toEqual({ falha: "sem_internet" });
});

it("as equipes que ficam no aparelho são lidas só com a chave de quem as pediu", async () => {
  rede.mockImplementation(async () => new Response("[]"));
  await entrar("dani");
  expect(await servidor.equipes.ler("dani")).toEqual({ valor: [] });
  expect(new Set(chaves())).toEqual(new Set(["Bearer chave-de-dani"]));
  rede.mockClear();
  await entrar("edi");
  expect(await servidor.equipes.ler("dani")).toEqual({ falha: "outra_conta" });
  expect(rede).not.toHaveBeenCalled();
});

it("as táticas e os treinos também: com outra pessoa dentro, nada sai em nome dela", async () => {
  const semLinhas = { headers: { "content-range": "*/0" } };
  rede.mockImplementation(async () => new Response("[]", semLinhas));
  await entrar("dani");
  const daDani = servidor.conteudoDe("dani");
  expect(await daDani.ler("leoes")).toEqual({
    valor: { taticas: [], treinos: [], estudos: [] },
  });
  expect(new Set(chaves())).toEqual(new Set(["Bearer chave-de-dani"]));
  rede.mockClear();
  await entrar("edi");
  const estudo = { taticaId: "a1", pessoaId: "dani" };
  for (const pedir of [
    () => daDani.ler("leoes"),
    () => daDani.gravarTatica("leoes", TATICA, null),
    () => daDani.apagarTatica("leoes", "a1", "r1"),
    () => daDani.marcarEstudo("leoes", estudo, true),
  ]) {
    expect(await pedir()).toEqual({ falha: "outra_conta" });
  }
  expect(rede).not.toHaveBeenCalled();
});
