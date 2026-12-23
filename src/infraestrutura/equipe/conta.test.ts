import { createHash } from "node:crypto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { banco } from "./cliente";
import { concluirEntrada, encerrarSessao, entrarComGoogle, lerConta, sair } from "./conta";
import { criarEquipes } from "./equipes";
import * as navegador from "./navegador";
import {
  esquecerConvite,
  guardarConvite,
  guardarEscolhida,
  lerConviteGuardado,
  lerDonoDaSessao,
} from "./oQueFicaNoAparelho";

/** O cliente de login de verdade, com a rede de mentira. */
jest.mock("./configuracao", () => ({
  ENDERECO_DO_BANCO: "https://banco.test",
  CHAVE_PUBLICA: "chave-publica",
}));
jest.mock("./navegador", () => ({ irPara: jest.fn(), estaSemSinal: jest.fn(() => false) }));
jest.mock("../aparelho/compartilhar", () => ({
  enderecoCompleto: (rota: string) => `https://site.test/app${rota}`,
}));

const CODIGO = "0123456789abcdef".repeat(4);
const PESSOA = {
  id: "p1",
  aud: "authenticated",
  email: "dani@exemplo.test",
  user_metadata: { full_name: "Dani\u202e Prado", avatar_url: "https://foto.test/a.png" },
  app_metadata: {},
};
const DA_PESSOA = {
  "prancheta:posicao": "P",
  "prancheta:estudo:diagonal": "1",
  "prancheta:arquivada:diagonal": "1",
  "prancheta:tatica:minha": "{}",
  "prancheta:tipo:Rotação": "1",
  "prancheta:treino:t1": "{}",
  "prancheta:convite-de-instalar": "1",
};

const rede = jest.fn<Promise<Response>, [URL | string, RequestInit]>();
const responder = (corpo: unknown, status = 200) =>
  rede.mockResolvedValueOnce(new Response(JSON.stringify(corpo), { status }));
let entradas = 0;
/** Cada uma com a sua chave de renovar, como as do servidor: é por ela que o login sabe se já mudou. */
const sessao = (validade = 3600) => ({
  access_token: "chave-de-acesso",
  refresh_token: `renovar-${++entradas}`,
  token_type: "bearer",
  expires_in: validade,
  expires_at: Math.floor(Date.now() / 1000) + validade,
  provider_token: "chave-do-google",
  provider_refresh_token: "outra-do-google",
  user: PESSOA,
});
const guardarSessaoDe = (id: string) =>
  AsyncStorage.setItem("prancheta:equipe:sessao", JSON.stringify({ user: { id } }));
const irPara = jest.mocked(navegador.irPara);
const guardados = async () =>
  Object.fromEntries(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()));

async function entrar() {
  await entrarComGoogle("/equipe");
  responder(sessao());
  return concluirEntrada({ code: "codigo-do-google" });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  await AsyncStorage.multiSet(Object.entries(DA_PESSOA));
  rede.mockReset().mockRejectedValue(new TypeError("Failed to fetch"));
  irPara.mockClear();
  global.fetch = rede as unknown as typeof fetch;
});

it("vai ao Google com PKCE, pede para escolher a conta e não leva o código do convite", async () => {
  await guardarConvite(CODIGO);
  expect(await entrarComGoogle("/convite")).toBeNull();
  const ida = new URL(irPara.mock.calls[0]![0]);
  expect(ida.origin + ida.pathname).toBe("https://banco.test/auth/v1/authorize");
  const { provider, redirect_to, code_challenge, prompt } = Object.fromEntries(ida.searchParams);
  expect({ provider, redirect_to, prompt }).toEqual({
    provider: "google",
    redirect_to: expect.stringMatching(/^https:\/\/site\.test\/app\/convite\?sb_flow_id=[\w-]+$/),
    prompt: "select_account",
  });
  expect(code_challenge).toBeTruthy();
  expect(ida.href).not.toContain(CODIGO);
  expect(await lerConviteGuardado()).toBe(CODIGO);
});

it("sem sinal não sai do app", async () => {
  jest.mocked(navegador.estaSemSinal).mockReturnValueOnce(true);
  expect(await entrarComGoogle("/equipe")).toBe("sem_internet");
  expect(irPara).not.toHaveBeenCalled();
});

it("na volta troca o código pela sessão, que fica guardada sem as chaves do Google", async () => {
  expect(await entrar()).toBeNull();
  const [endereco, { body }] = rede.mock.calls[0]!;
  expect(String(endereco)).toBe("https://banco.test/auth/v1/token?grant_type=pkce");
  expect(JSON.parse(body as string)).toMatchObject({
    auth_code: "codigo-do-google",
    code_verifier: expect.stringMatching(/^.{43,}$/),
  });
  expect(await lerConta()).toEqual({
    valor: { pessoaId: "p1", email: "dani@exemplo.test", nome: "Dani Prado" },
  });
  const tudo = JSON.stringify(await guardados());
  expect(tudo).toContain("chave-de-acesso");
  expect(tudo).not.toMatch(/chave-do-google|outra-do-google/);
});

it("desistir no Google não é falha, e o resto que ele manda é", async () => {
  expect(await concluirEntrada({ error: "access_denied" })).toBeNull();
  expect(await concluirEntrada({ error: "server_error" })).toBe("defeito");
  expect(await concluirEntrada({})).toBeNull();
  expect(await lerConta()).toEqual({ valor: null });
});

it("código que não serve mais é falha, e sem rede a falha é a de internet", async () => {
  await entrarComGoogle("/equipe");
  responder({ error_code: "flow_state_not_found", msg: "não" }, 404);
  expect(await concluirEntrada({ code: "velho" })).toBe("defeito");
  await entrarComGoogle("/equipe");
  expect(await concluirEntrada({ code: "novo" })).toBe("sem_internet");
});

it("sair apaga tudo da conta e nada da pessoa, mesmo sem internet", async () => {
  await entrar();
  await guardarConvite(CODIGO);
  await AsyncStorage.setItem("prancheta:equipe:algo-novo", "de uma versão que ainda vem");
  expect(await sair("p1")).toEqual({ valor: null });
  expect(await guardados()).toEqual(DA_PESSOA);
  expect(await lerConta()).toEqual({ valor: null });
});

it("a sessão que o banco recusou sai, e o convite que a pessoa abria fica", async () => {
  await entrar();
  await guardarConvite(CODIGO);
  expect(await lerDonoDaSessao()).toBe("p1");
  expect(await encerrarSessao("p1")).toBe(true);
  expect(await lerConta()).toEqual({ valor: null });
  expect(await lerDonoDaSessao()).toBeNull();
  expect(await guardados()).toEqual({ ...DA_PESSOA, "prancheta:equipe:convite": CODIGO });
});

it("recusa atrasada não encerra a sessão de quem entrou depois", async () => {
  await entrar();
  const antes = await guardados();
  expect(await encerrarSessao("quem-saiu")).toBe(false);
  expect(await guardados()).toEqual(antes);
});

it("nem a de quem entra enquanto o servidor é avisado", async () => {
  await entrar();
  rede.mockImplementationOnce(async () => {
    await guardarSessaoDe("p2");
    return new Response(null, { status: 204 });
  });
  expect(await encerrarSessao("p1")).toBe(true);
  expect(await lerDonoDaSessao()).toBe("p2");
});

it("sem sessão, a recusa não desfaz a entrada que outra aba começou", async () => {
  await entrarComGoogle("/equipe");
  expect(await encerrarSessao("p1")).toBe(true);
  responder(sessao());
  expect(await concluirEntrada({ code: "codigo" })).toBeNull();
});

it("renovação recusada em definitivo leva junto a equipe escolhida, e só ela", async () => {
  await entrarComGoogle("/equipe");
  responder(sessao(-10));
  await concluirEntrada({ code: "codigo" });
  await guardarEscolhida("leoes");
  await guardarConvite(CODIGO);
  responder({ error_code: "refresh_token_not_found", msg: "não" }, 400);
  expect(await lerConta()).toEqual({ valor: null });
  expect(await guardados()).toEqual({ ...DA_PESSOA, "prancheta:equipe:convite": CODIGO });
});

it("de quem é a sessão se lê mesmo vencida e sem rede", async () => {
  await entrarComGoogle("/equipe");
  responder(sessao(-10));
  await concluirEntrada({ code: "codigo" });
  expect(await lerDonoDaSessao()).toBe("p1");
  await AsyncStorage.setItem("prancheta:equipe:sessao", "lixo");
  expect(await lerDonoDaSessao()).toBeNull();
});

it("duas abas entrando ao mesmo tempo: cada volta usa o segredo da própria ida", async () => {
  const idaDe = async () => {
    await entrarComGoogle("/equipe");
    const { searchParams } = new URL(irPara.mock.lastCall![0]);
    return {
      desafio: searchParams.get("code_challenge"),
      sb_flow_id: new URL(searchParams.get("redirect_to")!).searchParams.get("sb_flow_id")!,
    };
  };
  const [primeira, segunda] = [await idaDe(), await idaDe()];
  for (const { desafio, sb_flow_id } of [primeira, segunda]) {
    responder(sessao());
    expect(await concluirEntrada({ code: "codigo", sb_flow_id })).toBeNull();
    const { code_verifier } = JSON.parse(rede.mock.lastCall![1].body as string);
    expect(createHash("sha256").update(code_verifier).digest("base64url")).toBe(desafio);
  }
  // A volta de uma ida que não é deste aparelho falha sem estragar a próxima.
  expect(await concluirEntrada({ code: "codigo", sb_flow_id: "0".repeat(32) })).toBe("defeito");
  expect(await entrar()).toBeNull();
});

it("sair com a sessão vencida e a rede caindo não espera, e a renovação atrasada não a traz de volta", async () => {
  await entrarComGoogle("/equipe");
  responder(sessao(-10));
  await concluirEntrada({ code: "codigo" });
  let chegar!: (resposta: Response) => void;
  rede.mockReturnValueOnce(new Promise((pronto) => (chegar = pronto)));
  const lendo = lerConta();
  expect(await sair("p1")).toEqual({ valor: null });
  chegar(new Response(JSON.stringify(sessao())));
  await lendo;
  await new Promise((pronto) => setTimeout(pronto, 50));
  expect(await guardados()).toEqual(DA_PESSOA);
}, 10_000);

describe("sair quando outra pessoa já entrou neste aparelho", () => {
  const DE_P1 = "prancheta:equipe:rascunho:leoes:p1:tatica:a1";
  const DE_P2 = {
    "prancheta:equipe:sessao": JSON.stringify({
      ...sessao(),
      access_token: "de-p2",
      user: { id: "p2" },
    }),
    "prancheta:equipe:minhas": JSON.stringify({ pessoaId: "p2", equipes: [] }),
    "prancheta:equipe:escolhida": "leoes",
    "prancheta:equipe:copia:leoes:p2": "{}",
    "prancheta:equipe:rascunho:leoes:p2:tatica:a1": "o que ela desenhou",
    "prancheta:equipe:estudo:leoes:p2:a1": "sim",
  };
  /** Menos o segredo de cada ida ao Google, que ninguém mais usa. */
  const semSegredos = async () =>
    Object.fromEntries(
      Object.entries(await guardados()).filter(([chave]) => !chave.endsWith("code-verifier")),
    );
  const entrarNoLugar = () => AsyncStorage.multiSet(Object.entries(DE_P2));

  it("só tira o que a primeira soube que perderia", async () => {
    await entrar();
    await AsyncStorage.setItem(DE_P1, "avisado");
    await entrarNoLugar();
    const pedidos = rede.mock.calls.length;
    expect(await sair("p1", [DE_P1])).toEqual({ valor: null });
    expect(await semSegredos()).toEqual({ ...DA_PESSOA, ...DE_P2 });
    // E a sessão dela não se encerra no servidor.
    expect(rede).toHaveBeenCalledTimes(pedidos);
  });

  it("entrando enquanto a sessão vencida da primeira se renova, também", async () => {
    await entrarComGoogle("/equipe");
    responder(sessao(-10));
    await concluirEntrada({ code: "codigo" });
    await AsyncStorage.setItem(DE_P1, "avisado");
    rede.mockImplementationOnce(async () => {
      await entrarNoLugar();
      return new Response(JSON.stringify(sessao()));
    });
    expect(await sair("p1", [DE_P1])).toEqual({ valor: null });
    expect(await semSegredos()).toEqual({ ...DA_PESSOA, ...DE_P2 });
  });
});

it("se o aparelho não apagar, sair diz que não deu", async () => {
  await entrar();
  const apagar = jest.mocked(AsyncStorage.multiRemove);
  const deVerdade = apagar.getMockImplementation();
  apagar.mockRejectedValue(new Error("não deu"));
  expect(await sair("p1")).toEqual({ falha: "defeito" });
  apagar.mockImplementation(deVerdade);
});

it("manda a chave de quem entrou, e sem ninguém só a pública", async () => {
  const equipes = criarEquipes(banco);
  const cabecalhos = () => new Headers(rede.mock.lastCall![1].headers);
  responder([{ convidou: "Dani", equipe: "Leões" }]);
  await equipes.verConvite(CODIGO);
  expect(cabecalhos().get("apikey")).toBe("chave-publica");
  expect(cabecalhos().get("authorization")).toBeNull();
  expect(String(rede.mock.lastCall![0])).not.toContain(CODIGO);
  await entrar();
  responder("nova");
  await equipes.criar("Leões");
  expect(cabecalhos().get("apikey")).toBe("chave-publica");
  expect(cabecalhos().get("authorization")).toBe("Bearer chave-de-acesso");
});

it("sessão vencida sem rede é falta de internet, e não alguém de fora", async () => {
  await entrarComGoogle("/equipe");
  responder(sessao(-10));
  await concluirEntrada({ code: "codigo" });
  jest.mocked(navegador.estaSemSinal).mockReturnValue(true);
  expect(await lerConta()).toEqual({ falha: "sem_internet" });
  expect(await criarEquipes(banco).criar("Leões")).toEqual({ falha: "sem_internet" });
  expect(rede.mock.calls.filter(([alvo]) => String(alvo).includes("/rest/"))).toEqual([]);
  jest.mocked(navegador.estaSemSinal).mockReturnValue(false);
});

it("o convite guardado só volta se for um código, e some depois de usado", async () => {
  await guardarConvite("lixo");
  expect(await lerConviteGuardado()).toBeNull();
  await guardarConvite(CODIGO);
  await esquecerConvite();
  expect(await guardados()).toEqual(DA_PESSOA);
});
