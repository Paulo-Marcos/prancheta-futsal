import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import type { Papel } from "@/dominio/equipe/papeis";
import { criarTatica } from "@/dominio/tatica/criar";
import { atualizarDeNovo } from "@/infraestrutura/equipe/atualizar";
import { sair } from "@/infraestrutura/equipe/conta";
import { ligarServidor } from "@/infraestrutura/equipe/ligacao";
import { conferirSaida, lerEquipeAtiva } from "@/infraestrutura/equipe/lugar";
import { lerMinhas } from "@/infraestrutura/equipe/minhas";
import { guardaDaSessao, guardarEscolhida } from "@/infraestrutura/equipe/oQueFicaNoAparelho";
import { servidor } from "@/infraestrutura/equipe/servidor";
import { rotas } from "./equipeDeTeste";
import { criarLeitura } from "./lerMinhaEquipe";
import { TelaDeConvite } from "./TelaDeConvite";
import { TelaDeEquipe } from "./TelaDeEquipe";

/**
 * As telas com o login e o cliente de verdade, e só a rede de mentira: em nome de quem cada gravação da
 * equipe sai quando outra pessoa entra neste celular, por outra aba, enquanto a tela mostra a primeira.
 */
jest.mock("@/infraestrutura/equipe/configuracao", () => ({
  ENDERECO_DO_BANCO: "https://banco.test",
  CHAVE_PUBLICA: "chave-publica",
}));
jest.mock("@/infraestrutura/equipe/navegador", () => ({
  irPara: jest.fn(),
  estaSemSinal: () => false,
}));
jest.mock("expo-router", () => jest.requireActual("./equipeDeTeste").simularRotas());
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const SESSAO = "prancheta:equipe:sessao";
const CODIGO = "0123456789abcdef".repeat(4);
const NOMES = { dani: "Dani Prado", edi: "Edi Souza", cris: "Cris Lima", rafa: "Rafa Dias" };

let entradas = 0;
/** Cada uma com a sua chave de renovar, como as do servidor: é por ela que o login sabe se já mudou. */
const montarSessao = (id: "dani" | "edi", validade = 3600) => ({
  access_token: `chave-de-${id}`,
  refresh_token: `renovar-${++entradas}`,
  token_type: "bearer",
  expires_in: validade,
  expires_at: Math.floor(Date.now() / 1000) + validade,
  user: { id, email: `${id}@exemplo.test`, user_metadata: { full_name: NOMES[id] } },
});
/** Pelo mesmo lugar por onde o login guarda. */
const entrar = (id: "dani" | "edi", validade?: number) =>
  guardaDaSessao.setItem(SESSAO, JSON.stringify(montarSessao(id, validade)));

let trocou = false;
/** Edi entra logo depois de o app ler que quem está dentro é Dani. */
function trocarNoMeio() {
  jest.mocked(AsyncStorage.getItem).mockImplementationOnce(async (chave) => {
    const lido = await AsyncStorage.getItem(chave);
    if (chave !== SESSAO) {
      trocarNoMeio();
      return lido;
    }
    await entrar("edi");
    trocou = true;
    return lido;
  });
}

type Pedido = { tabela: string; metodo: string; quem: string | null };
let gravacoes: Pedido[] = [];
let leituras: Pedido[] = [];
/**
 * O que acontece neste celular enquanto o banco responde ao próximo pedido desta tabela. Se devolver uma
 * resposta, é a que chega.
 */
let noAr: { tabela: string; fazer: () => Promise<unknown> } | null = null;
/** A resposta ao próximo pedido desta tabela só chega quando o teste soltar. */
function segurar(tabela: string): (outra?: Response) => Promise<void> {
  let soltar: (outra?: Response) => void = () => {};
  const espera = new Promise<Response | undefined>((pronto) => (soltar = pronto));
  noAr = { tabela, fazer: () => espera };
  return async (outra) => {
    soltar(outra);
    await passar();
  };
}

type EquipeNoBanco = { id: string; nome: string; papel: Papel };
/** As equipes de Dani no banco, que só mudam quando o teste diz. */
let doBanco: { equipe: unknown[]; membro: unknown[] };
function mudarEquipes(equipes: readonly EquipeNoBanco[]) {
  doBanco.equipe = equipes.map(({ id, nome }) => ({ id, nome }));
  doBanco.membro = equipes.map(({ id, papel }) => ({
    ...{ equipe_id: id, pessoa_id: "dani", papel, posicao: null },
  }));
}
/** O que o banco passa a ter quando aceita uma gravação. */
let aoGravar = () => {};

/** O banco: aceita tudo de qualquer pessoa, e anota quem pediu para gravar. */
function abrirRede(papelDeDani: Papel, sozinha: boolean) {
  const membros = [
    { pessoa_id: "dani", papel: papelDeDani },
    ...(sozinha ? [] : [{ pessoa_id: "edi", papel: "editor" }]),
    ...(sozinha ? [] : [{ pessoa_id: "cris", papel: "atleta" }]),
    ...(papelDeDani === "dono" ? [] : [{ pessoa_id: "rafa", papel: "dono" }]),
  ].map((este) => ({ ...este, equipe_id: "leoes", posicao: null }));
  doBanco = { equipe: [{ id: "leoes", nome: "Leões" }], membro: membros };
  aoGravar = () => {};
  const outras: Record<string, unknown[]> = {
    perfil: Object.entries(NOMES).map(([id, nome]) => ({ id, nome })),
    convite: [{ id: "c1" }],
  };
  const funcoes: Record<string, unknown> = {
    criar_equipe: "nova",
    aceitar_convite: "leoes",
    criar_convite: [{ id: "c2", token: CODIGO }],
    ver_convite: [{ convidou: "Rafa", equipe: "Leões", papel: "atleta" }],
  };
  global.fetch = (async (alvo: URL | string, opcoes: RequestInit = {}) => {
    const { pathname } = new URL(String(alvo));
    const metodo = opcoes.method ?? "GET";
    const tabela = pathname.split("/").at(-1)!;
    const linhas = { ...outras, ...doBanco }[tabela] ?? [];
    const quem = new Headers(opcoes.headers).get("Authorization");
    if (noAr?.tabela === tabela) {
      const { fazer } = noAr;
      noAr = null;
      const outra = await fazer();
      if (outra instanceof Response) return outra;
    }
    if (!pathname.startsWith("/rest/v1/")) return new Response("{}");
    if (tabela.startsWith("ler_") || tabela === "estudo") {
      return new Response("[]", { headers: { "content-range": "*/0" } });
    }
    if (metodo === "HEAD") {
      return new Response(null, { headers: { "content-range": `*/${linhas.length}` } });
    }
    if (metodo === "GET") leituras.push({ tabela, metodo, quem });
    if (metodo === "GET") return new Response(JSON.stringify(linhas));
    if (tabela !== "ver_convite") {
      gravacoes.push({ tabela, metodo, quem });
      aoGravar();
    }
    const resposta = pathname.includes("/rpc/") ? (funcoes[tabela] ?? null) : [{ id: "x" }];
    return new Response(JSON.stringify(resposta));
  }) as typeof fetch;
}

jest.useFakeTimers();
const usuario = userEvent.setup();
const passar = () => act(async () => jest.advanceTimersByTime(500));
type Passo =
  string | RegExp | { escrever: string; em: string | RegExp } | { opcao: string | RegExp };

async function dar(passo: Passo) {
  // Cada etapa de uma folha só ouve o toque depois do eco do anterior.
  await passar();
  if (typeof passo === "object" && "escrever" in passo) {
    await fireEvent.changeText(screen.getByLabelText(passo.em), passo.escrever);
  } else if (typeof passo === "object" && "opcao" in passo) {
    await usuario.press(screen.getByRole("radio", { name: passo.opcao }));
  } else {
    await usuario.press(screen.getByRole("button", { name: passo }));
  }
}

type Gravacao = {
  nome: string;
  /** O último é o que grava. */
  passos: readonly Passo[];
  pedido: string;
  papel?: Papel;
  sozinha?: boolean;
  /** Pede mais de uma coisa: trocando no meio, a gravação, que é a última, já não sai. */
  emDuasIdas?: boolean;
};
const CONVITE = "aceitar o convite";
const escreverNome = (nome: string) => ({ escrever: nome, em: "Nome da equipe" });
const SAIR = ["Sua conta", "Sair de Leões"];

const GRAVACOES: readonly Gravacao[] = [
  { nome: CONVITE, passos: ["Entrar na equipe"], pedido: "POST aceitar_convite" },
  {
    nome: "excluir a conta",
    papel: "atleta",
    passos: ["Sua conta", "Excluir minha conta", "Excluir minha conta"],
    pedido: "POST excluir_conta",
  },
  {
    nome: "criar equipe",
    passos: [/Trocar$/, "Criar outra equipe", escreverNome("Azul"), "Criar equipe"],
    pedido: "POST criar_equipe",
  },
  {
    nome: "mudar o nome",
    passos: [/Trocar$/, "Mudar o nome", escreverNome("Azul"), "Salvar"],
    pedido: "PATCH equipe",
  },
  {
    nome: "excluir a equipe",
    passos: [
      /Trocar$/,
      "Excluir Leões",
      { escrever: "Leões", em: /^Para confirmar/ },
      "Excluir equipe",
    ],
    pedido: "DELETE equipe",
  },
  {
    nome: "excluir a equipe em que está só, ao sair dela",
    sozinha: true,
    passos: [...SAIR, "Excluir equipe"],
    pedido: "DELETE equipe",
    emDuasIdas: true,
  },
  {
    nome: "sair da equipe",
    papel: "editor",
    passos: [...SAIR, "Sair da equipe"],
    pedido: "DELETE membro",
  },
  {
    nome: "remover alguém",
    passos: [/^Cris Lima/, "Remover", "Remover"],
    pedido: "DELETE membro",
  },
  {
    nome: "passar a posse",
    passos: [/^Cris Lima/, "Passar a posse", "Passar a posse"],
    pedido: "POST transferir_posse",
  },
  {
    nome: "mudar o papel",
    passos: [/^Cris Lima/, { opcao: /^Editor/ }],
    pedido: "POST mudar_papel",
  },
  {
    nome: "mudar a posição",
    passos: [/^Cris Lima/, { opcao: "Goleiro" }],
    pedido: "PATCH membro",
  },
  { nome: "criar um link", passos: ["Convidar", "Criar link"], pedido: "POST criar_convite" },
  {
    nome: "cancelar os links que valem",
    passos: ["Convidar", /^Cancelar 1 link/],
    pedido: "PATCH convite",
  },
  {
    nome: "cancelar o link recém-criado",
    passos: ["Convidar", "Criar link", "Cancelar este link"],
    pedido: "PATCH convite",
  },
];

async function chegarAoUltimoPasso({ nome, passos, papel = "dono", sozinha = false }: Gravacao) {
  await AsyncStorage.clear();
  await entrar("dani");
  abrirRede(papel, sozinha);
  rotas.parametros = nome === CONVITE ? { "#": CODIGO } : {};
  await render(nome === CONVITE ? <TelaDeConvite capa={null} /> : <TelaDeEquipe />);
  await passar();
  for (const passo of passos.slice(0, -1)) await dar(passo);
  await passar();
  gravacoes = [];
  trocou = false;
  return () => dar(passos.at(-1)!).then(passar);
}
/** Pela frase do convite, ou por "Sua conta": aberta a folha de antes, o botão dela nem se acha. */
async function lerQuemATelaMostra({ nome }: Gravacao) {
  if (nome !== CONVITE) {
    expect(screen.queryByRole("button", { name: "Fechar" })).toBeNull();
    await dar("Sua conta");
  }
  return /\w+@exemplo\.test/.exec(String(screen.getByText(/@exemplo\.test/).props.children))?.[0];
}
const pedidos = () => gravacoes.map(({ metodo, tabela }) => `${metodo} ${tabela}`);

describe.each(GRAVACOES)("$nome", (gravacao) => {
  it("sem troca, sai em nome de quem a tela mostra", async () => {
    const gravar = await chegarAoUltimoPasso(gravacao);
    await gravar();
    expect(pedidos()).toEqual([gravacao.pedido]);
    expect(gravacoes[0]?.quem).toBe("Bearer chave-de-dani");
  });

  it("outra pessoa já entrou: nada sai, e a tela passa a ser a dela", async () => {
    const gravar = await chegarAoUltimoPasso(gravacao);
    await entrar("edi");
    await gravar();
    expect(gravacoes).toEqual([]);
    expect(await lerQuemATelaMostra(gravacao)).toBe("edi@exemplo.test");
  });

  it("outra pessoa entra entre a conferência e o envio: nunca sai em nome dela", async () => {
    const gravar = await chegarAoUltimoPasso(gravacao);
    trocarNoMeio();
    await gravar();
    expect(trocou).toBe(true);
    expect(pedidos()).toEqual(gravacao.emDuasIdas ? [] : [gravacao.pedido]);
    expect(gravacoes.filter(({ quem }) => quem !== "Bearer chave-de-dani")).toEqual([]);
  });
});

describe("o que é de quem entrou fica como está", () => {
  const rascunhoDe = (id: string) => `prancheta:equipe:rascunho:leoes:${id}:tatica:a1`;
  const desenhar = (nome: string) =>
    JSON.stringify({
      tipo: "tatica",
      registro: criarTatica({ id: "a1", nome, tipo: "Rotação", formacao: "3-1" }),
      revisao: null,
      pronto: true,
    });
  const DO_EDI = {
    [rascunhoDe("edi")]: desenhar("Do Edi"),
    "prancheta:equipe:estudo:leoes:edi:a1": "sim",
    "prancheta:equipe:copia:leoes:edi": JSON.stringify({ taticas: [], treinos: [], estudos: [] }),
    "prancheta:equipe:escolhida": "leoes",
    "prancheta:equipe:convite": CODIGO,
  };
  /** Edi entra por outra aba, e já fez coisas na equipe. */
  async function entrarComTrabalho() {
    await entrar("edi");
    await AsyncStorage.multiSet(Object.entries(DO_EDI));
  }
  async function conferirQueFicou() {
    const guardados = Object.fromEntries(
      await AsyncStorage.multiGet([SESSAO, ...Object.keys(DO_EDI)]),
    );
    expect(guardados).toEqual({ ...DO_EDI, [SESSAO]: expect.stringContaining("chave-de-edi") });
    expect(await AsyncStorage.getAllKeys()).not.toContain("prancheta:tatica:a1");
  }
  async function abrirComPendente(papel: Papel = "editor") {
    await AsyncStorage.clear();
    await entrar("dani");
    await AsyncStorage.setItem(rascunhoDe("dani"), desenhar("Da Dani"));
    abrirRede(papel, false);
    rotas.parametros = {};
    await render(<TelaDeEquipe />);
    await dar("Sua conta");
  }

  it("excluir a conta com outra pessoa entrando enquanto o pedido está no ar", async () => {
    await abrirComPendente();
    await dar("Excluir minha conta");
    noAr = { tabela: "excluir_conta", fazer: entrarComTrabalho };
    await dar("Excluir minha conta");
    await passar();
    await conferirQueFicou();
    // Do que é de quem excluiu, sai o que o aviso disse que sairia.
    expect(await AsyncStorage.getItem(rascunhoDe("dani"))).toBeNull();
    await dar("Sua conta");
    expect(screen.getByText("edi@exemplo.test")).toBeOnTheScreen();
  });

  it("“Sair da conta” com outra pessoa já dentro", async () => {
    await abrirComPendente();
    await dar("Sair da conta");
    await entrarComTrabalho();
    await dar("Sair mesmo assim");
    await passar();
    await conferirQueFicou();
    expect(await AsyncStorage.getItem(rascunhoDe("dani"))).toBeNull();
    await dar("Sua conta");
    expect(screen.getByText("edi@exemplo.test")).toBeOnTheScreen();
  });

  describe.each([
    ["sair da equipe", [...SAIR, "Sair da equipe"], "membro", "editor"],
    [
      "excluir a equipe",
      [/Trocar$/, "Excluir Leões", { escrever: "Leões", em: /^Para confirmar/ }, "Excluir equipe"],
      "equipe",
      "dono",
    ],
  ] as const)("%s", (_, passos, tabela, papel) => {
    const LEVADAS = "prancheta:equipe:levadas:leoes";
    const MINHAS = "prancheta:equipe:minhas";
    const ESTUDO = "prancheta:equipe:estudo:leoes:dani:a1";
    const COPIA = "prancheta:equipe:copia:leoes:dani";

    async function chegar() {
      await abrirComPendente(papel);
      await AsyncStorage.multiSet([
        [LEVADAS, "[]"],
        [ESTUDO, "sim"],
        [COPIA, DO_EDI["prancheta:equipe:copia:leoes:edi"]],
      ]);
      await dar("Fechar");
      for (const passo of passos.slice(0, -1)) await dar(passo);
      await passar();
    }
    const confirmar = () => dar(passos.at(-1)!).then(passar);
    const daDani = async () =>
      (await AsyncStorage.getAllKeys()).filter((chave) => /:dani(:|$)/.test(chave));

    it("com outra pessoa entrando enquanto o pedido está no ar", async () => {
      await chegar();
      let doEdi = "";
      noAr = {
        tabela,
        fazer: async () => {
          await sair("dani", [rascunhoDe("dani")]);
          await entrarComTrabalho();
          expect(await criarLeitura({})()).toMatchObject({ conta: { pessoaId: "edi" } });
          await AsyncStorage.setItem(LEVADAS, '["m1"]');
          await AsyncStorage.setItem(COPIA, DO_EDI["prancheta:equipe:copia:leoes:edi"]);
          doEdi = (await AsyncStorage.getItem(MINHAS))!;
        },
      };
      // O que se confere é o que sair da equipe deixa: a leitura que vem depois já a traria de volta.
      jest.mocked(AsyncStorage.setItem).mockClear();
      await confirmar();
      expect(doEdi).toContain("leoes");
      const gravadas = jest
        .mocked(AsyncStorage.setItem)
        .mock.calls.filter(([chave]) => chave === MINHAS)
        .map(([, valor]) => valor);
      expect(gravadas).toEqual(gravadas.map(() => doEdi));
      expect(await AsyncStorage.getItem(MINHAS)).toBe(doEdi);
      expect(await AsyncStorage.getItem(LEVADAS)).toBe('["m1"]');
      await conferirQueFicou();
      expect(await daDani()).toEqual([]);
    });

    it("sem ninguém entrando, sai do aparelho tudo o que é dela", async () => {
      await chegar();
      await confirmar();
      expect(await daDani()).toEqual([]);
      expect(await AsyncStorage.getItem(LEVADAS)).toBeNull();
    });

    it("se a sessão sair enquanto o pedido está no ar, também", async () => {
      await chegar();
      noAr = { tabela, fazer: () => guardaDaSessao.removeItem(SESSAO) };
      await confirmar();
      expect(await daDani()).toEqual([]);
      expect(await AsyncStorage.getItem(LEVADAS)).toBeNull();
    });
  });
});

async function abrirADaDani() {
  await AsyncStorage.clear();
  await entrar("dani");
  abrirRede("dono", false);
  rotas.parametros = {};
  ligarServidor(async () => servidor);
  await render(<TelaDeEquipe />);
  await passar();
}

describe("a leitura das equipes, que fica no aparelho", () => {
  const minhas = async () =>
    JSON.parse((await AsyncStorage.getItem("prancheta:equipe:minhas")) ?? "null");
  const guardadasPara = () =>
    jest
      .mocked(AsyncStorage.setItem)
      .mock.calls.filter(([chave]) => chave === "prancheta:equipe:minhas")
      .map(([, valor]) => JSON.parse(valor).pessoaId);

  it.each([
    ["entre a conferência e o envio", ["edi"], trocarNoMeio],
    [
      "enquanto o banco responde",
      ["dani", "edi"],
      () => (noAr = { tabela: "perfil", fazer: () => entrar("edi") }),
    ],
  ])("outra pessoa entra %s: só se guarda a de quem ficou", async (_, leram, trocar) => {
    await AsyncStorage.clear();
    await entrar("dani");
    abrirRede("dono", false);
    rotas.parametros = {};
    jest.mocked(AsyncStorage.setItem).mockClear();
    leituras = [];
    trocar();
    await render(<TelaDeEquipe />);
    await passar();
    // Nenhuma leitura pedida por uma sai com a chave da outra, nem para ser jogada fora.
    const quemLeu = leituras.filter(({ tabela }) => tabela === "equipe").map(({ quem }) => quem);
    expect(quemLeu).toEqual(leram.map((id) => `Bearer chave-de-${id}`));
    expect(guardadasPara()).toEqual(["edi"]);
    expect((await minhas()).equipes[0].meuPapel).toBe("editor");
    await dar("Sua conta");
    expect(screen.getByText("edi@exemplo.test")).toBeOnTheScreen();
  });

  /** Equipes, membros e perfis. */
  const PEDIDOS = 3;
  it("outra pessoa entra e logo volta a primeira: lê de novo, em vez de dizer que não abriu", async () => {
    await AsyncStorage.clear();
    await entrar("dani");
    abrirRede("dono", false);
    ligarServidor(async () => servidor);
    // A primeira leitura da sessão diz quem pede, e a seguinte assina o pedido.
    let lidas = 0;
    const ler = jest.mocked(AsyncStorage.getItem);
    const deVerdade = ler.getMockImplementation()!;
    ler.mockImplementation(async (chave, ...resto) => {
      const lido = await deVerdade(chave, ...resto);
      if (chave !== SESSAO || ++lidas > PEDIDOS + 1 || lidas === 1) return lido;
      return JSON.stringify({ ...JSON.parse(lido!), user: { id: "edi" } });
    });
    const leitura = await criarLeitura({})();
    ler.mockImplementation(deVerdade);
    expect(leitura).toMatchObject({ estado: "dentro", conta: { pessoaId: "dani" } });
    expect(lidas).toBeGreaterThan(PEDIDOS + 2);
  });

  it("e a leitura da lista também, em vez de ficar sem atualizar", async () => {
    await abrirADaDani();
    // A conta se lê uma vez, e a seguinte assina o primeiro pedido.
    let lidas = 0;
    const ler = jest.mocked(AsyncStorage.getItem);
    const deVerdade = ler.getMockImplementation()!;
    ler.mockImplementation(async (chave, ...resto) => {
      const lido = await deVerdade(chave, ...resto);
      if (chave !== SESSAO || ++lidas !== 2) return lido;
      return JSON.stringify(montarSessao("edi"));
    });
    const falha = await atualizarDeNovo("leoes");
    ler.mockImplementation(deVerdade);
    expect(falha).toBeNull();
    expect((await lerMinhas())?.pessoaId).toBe("dani");
  });
});

describe("a pessoa muda de equipe com uma leitura no ar", () => {
  const LEOES = { id: "leoes", nome: "Leões", papel: "dono" } as const;
  const TIGRES = { id: "tigres", nome: "Tigres", papel: "atleta" } as const;
  const NOVA = { id: "nova", nome: "Azul", papel: "dono" } as const;
  /** Em ordem de nome, como o app as guarda. */
  const daPessoa = async () => (await lerMinhas())?.equipes.map(({ nome }) => nome);

  type Mudanca = {
    gesto: string;
    antes: readonly EquipeNoBanco[];
    depois: readonly EquipeNoBanco[];
    ativa: string | undefined;
  };
  const MUDANCAS: readonly Mudanca[] = [
    { gesto: "criar equipe", antes: [LEOES], depois: [NOVA, LEOES], ativa: "Azul" },
    { gesto: CONVITE, antes: [TIGRES], depois: [LEOES, TIGRES], ativa: "Leões" },
    { gesto: "sair da equipe", antes: [LEOES, TIGRES], depois: [TIGRES], ativa: "Tigres" },
    { gesto: "excluir a equipe", antes: [LEOES, TIGRES], depois: [TIGRES], ativa: "Tigres" },
    {
      gesto: "excluir a equipe em que está só, ao sair dela",
      ...{ antes: [LEOES], depois: [], ativa: undefined },
    },
  ];

  /** Com as equipes de antes já no aparelho, a um passo do gesto. */
  async function chegarAoGesto(gesto: string, antes: readonly EquipeNoBanco[]) {
    ligarServidor(async () => servidor);
    const gravar = await chegarAoUltimoPasso(GRAVACOES.find(({ nome }) => nome === gesto)!);
    mudarEquipes(antes);
    await guardarEscolhida(antes[0]!.id);
    await atualizarDeNovo(antes[0]!.id);
    expect(await daPessoa()).toEqual(antes.map(({ nome }) => nome));
    return gravar;
  }

  describe.each(MUDANCAS)("$gesto", ({ gesto, antes, depois, ativa }) => {
    /** A leitura começa antes do gesto, e a resposta dela só chega depois dele. */
    async function mudarComLeituraNoAr(tabela: string, ler: () => Promise<unknown>) {
      const gravar = await chegarAoGesto(gesto, antes);
      const soltar = segurar(tabela);
      const lendo = ler();
      await passar();
      aoGravar = () => mudarEquipes(depois);
      await gravar();
      await soltar();
      return lendo;
    }
    async function conferir() {
      expect(await daPessoa()).toEqual(depois.map(({ nome }) => nome));
      expect((await lerEquipeAtiva())?.nome).toBe(ativa);
      expect(await conferirSaida()).toBeNull();
    }

    it("a da lista não desfaz o que ela fez, nem avisa de uma saída", async () => {
      await mudarComLeituraNoAr("ler_taticas", () => atualizarDeNovo(antes[0]!.id));
      await conferir();
      await atualizarDeNovo(depois[0]?.id ?? "leoes");
      await conferir();
    });

    it("nem a da aba Equipe, que mostra como ficou", async () => {
      const lida = await mudarComLeituraNoAr("perfil", criarLeitura({}));
      expect(lida).toMatchObject({ equipes: depois.map(({ nome }) => ({ nome })) });
      await conferir();
    });
  });

  describe.each([
    ["da lista", "ler_taticas", () => atualizarDeNovo("leoes")],
    ["da aba Equipe", "perfil", () => criarLeitura({})()],
  ])("a leitura %s", (_, tabela, ler) => {
    const conferirAsDuas = async () => {
      expect(await daPessoa()).toEqual(["Azul", "Leões"]);
      expect(await conferirSaida()).toBeNull();
    };

    it("não desfaz a equipe criada quando a resposta do servidor se perdeu", async () => {
      const criar = await chegarAoGesto("criar equipe", [LEOES]);
      const soltar = segurar(tabela);
      const lendo = ler();
      await passar();
      aoGravar = () => {
        mudarEquipes([NOVA, LEOES]);
        throw new TypeError("Failed to fetch");
      };
      await criar();
      // Para o app, falhou: ele não a levou para a nova.
      expect((await lerEquipeAtiva())?.nome).toBe("Leões");
      await soltar();
      await lendo;
      await conferirAsDuas();
    });

    it("nem a que começa com o pedido já no ar", async () => {
      const criar = await chegarAoGesto("criar equipe", [LEOES]);
      aoGravar = () => mudarEquipes([NOVA, LEOES]);
      const soltarPedido = segurar("criar_equipe");
      await criar();
      const soltar = segurar(tabela);
      const lendo = ler();
      await passar();
      expect(gravacoes).toEqual([]);
      await soltarPedido();
      expect(gravacoes).toHaveLength(1);
      await soltar();
      await lendo;
      await conferirAsDuas();
    });
  });
});

describe("quem saiu porque quis, com uma leitura no ar", () => {
  const daConta = async () =>
    (await AsyncStorage.getAllKeys()).filter((chave) => chave.startsWith("prancheta:equipe:"));
  const semNinguem = async () => {
    expect(await daConta()).toEqual([]);
    expect(await conferirSaida()).toBeNull();
  };

  it.each(["equipe", "ler_taticas", "ler_treinos"])(
    "a da lista (%s) não traz a equipe de volta ao aparelho",
    async (tabela) => {
      await abrirADaDani();
      const soltar = segurar(tabela);
      const lista = atualizarDeNovo("leoes");
      await passar();
      await dar("Sua conta");
      await dar("Sair da conta");
      await passar();
      expect(await daConta()).toEqual([]);
      await soltar();
      await lista;
      await semNinguem();
      expect(screen.getByRole("button", { name: "Entrar com o Google" })).toBeOnTheScreen();
      expect(screen.queryByText("Entre de novo")).toBeNull();
    },
  );

  it("a da aba Equipe também não, e ela sabe que não há ninguém dentro", async () => {
    await abrirADaDani();
    const soltar = segurar("perfil");
    const leitura = criarLeitura({})();
    await passar();
    await dar("Sua conta");
    await dar("Sair da conta");
    await passar();
    await soltar();
    expect(await leitura).toEqual({ estado: "fora", falha: null });
    await semNinguem();
  });

  /** Outra aba não conta as gravações desta: aqui só a conferência de quem está dentro protege. */
  describe("a sessão sai por outra aba", () => {
    it.each(["equipe", "ler_taticas", "ler_treinos"])(
      "a da lista (%s) não traz a equipe de volta ao aparelho",
      async (tabela) => {
        await abrirADaDani();
        const soltar = segurar(tabela);
        const lista = atualizarDeNovo("leoes");
        await passar();
        expect(await sair("dani")).toEqual({ valor: null });
        await soltar();
        await lista;
        await semNinguem();
      },
    );

    it("a da aba Equipe também não", async () => {
      await abrirADaDani();
      const soltar = segurar("perfil");
      const leitura = criarLeitura({})();
      await passar();
      expect(await sair("dani")).toEqual({ valor: null });
      await soltar();
      expect(await leitura).toEqual({ estado: "fora", falha: null });
      await semNinguem();
    });
  });

  it("a que ia pedir as equipes quando a sessão saiu não diz que a entrada deixou de valer", async () => {
    await abrirADaDani();
    jest.mocked(AsyncStorage.getItem).mockImplementationOnce(async (chave) => {
      const lido = await AsyncStorage.getItem(chave);
      expect(chave).toBe(SESSAO);
      await sair("dani");
      return lido;
    });
    expect(await criarLeitura({})()).toEqual({ estado: "fora", falha: null });
    await semNinguem();
  });

  it("o pedido de sair de uma pessoa não cala o aviso da entrada recusada de outra", async () => {
    await abrirADaDani();
    await AsyncStorage.setItem("prancheta:equipe:quem-sai", "edi");
    await AsyncStorage.removeItem(SESSAO);
    expect(await criarLeitura({})()).toEqual({ estado: "fora", falha: "entre_de_novo" });
    expect(await conferirSaida()).toMatchObject({ motivo: "entre de novo", equipe: "Leões" });
  });

  describe("enquanto o servidor não responde que soube da saída", () => {
    const RASCUNHO = "prancheta:equipe:rascunho:leoes:dani:tatica:a1";
    const PENDENTE = {
      tipo: "tatica",
      registro: criarTatica({ id: "a1", nome: "Da Dani", tipo: "Rotação", formacao: "3-1" }),
      revisao: null,
      pronto: true,
    };
    /** O login já tirou a sessão, e o resto da conta ainda está no aparelho. */
    async function comecarASair(antes = async () => {}) {
      await abrirADaDani();
      await antes();
      const soltar = segurar("logout");
      const saida = sair("dani", [RASCUNHO]);
      await act(async () => jest.advanceTimersByTime(1));
      expect(await daConta()).not.toContain(SESSAO);
      expect(await daConta()).toContain("prancheta:equipe:minhas");
      return async () => {
        await soltar();
        expect(await saida).toEqual({ valor: null });
      };
    }

    it("a leitura da lista não avisa de uma saída que a pessoa pediu", async () => {
      const terminar = await comecarASair();
      await atualizarDeNovo("leoes");
      expect(await conferirSaida()).toBeNull();
      await terminar();
      await semNinguem();
    });

    it("e o que ela soube que perderia não fica esperando que volte", async () => {
      const terminar = await comecarASair(async () => {
        await AsyncStorage.setItem(RASCUNHO, JSON.stringify(PENDENTE));
      });
      await atualizarDeNovo("leoes");
      expect(await daConta()).not.toContain("prancheta:equipe:quem-caiu");
      await terminar();
      await semNinguem();
    });

    it("nem a da aba Equipe, num aparelho sem espaço para guardar nada", async () => {
      const guardar = jest.mocked(AsyncStorage.setItem);
      const deVerdade = guardar.getMockImplementation()!;
      const terminar = await comecarASair(async () => {
        guardar.mockRejectedValue(new Error("QuotaExceededError"));
      });
      const leitura = await criarLeitura({})();
      await terminar();
      guardar.mockImplementation(deVerdade);
      expect(leitura).toEqual({ estado: "fora", falha: null });
      await semNinguem();
    });

    it("nem a da aba Equipe", async () => {
      const terminar = await comecarASair();
      expect(await criarLeitura({})()).toEqual({ estado: "fora", falha: null });
      await terminar();
      await semNinguem();
    });
  });

  describe("e o app fecha antes de terminar", () => {
    const RASCUNHO = "prancheta:equipe:rascunho:leoes:dani:tatica:a1";
    const DESENHO = JSON.stringify({
      tipo: "tatica",
      registro: criarTatica({ id: "a1", nome: "Da Dani", tipo: "Rotação", formacao: "3-1" }),
      revisao: null,
      pronto: true,
    });
    const renovada = () => new Response(JSON.stringify(montarSessao("dani")));
    const naoRenova = () =>
      new Response(JSON.stringify({ error_code: "refresh_token_not_found", msg: "não" }), {
        status: 400,
      });
    const responderA = (tabela: string, resposta: Response) =>
      (noAr = { tabela, fazer: async () => resposta });
    const vencer = async () => {
      const guardada = JSON.parse((await AsyncStorage.getItem(SESSAO))!);
      await AsyncStorage.setItem(SESSAO, JSON.stringify({ ...guardada, expires_at: 1 }));
    };

    /** O aparelho como estava no meio da saída, que é o que se acha ao abrir o app de novo. */
    async function fecharEReabrir(presoEm: "token" | "logout") {
      await abrirADaDani();
      if (presoEm === "token") await vencer();
      const soltar = segurar(presoEm);
      const saida = sair("dani");
      await act(async () => jest.advanceTimersByTime(1));
      const noAparelho = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
      await act(async () => jest.advanceTimersByTime(2500));
      await saida;
      await soltar(presoEm === "token" ? renovada() : undefined);
      await AsyncStorage.clear();
      await AsyncStorage.multiSet(noAparelho as [string, string][]);
      expect(await daConta()).toContain("prancheta:equipe:minhas");
      expect((await daConta()).includes(SESSAO)).toBe(presoEm === "token");
    }
    const desenhar = () => AsyncStorage.setItem(RASCUNHO, DESENHO);
    /** O que ela fez espera, e ela sabe. */
    async function conferirAviso() {
      expect(await conferirSaida()).toEqual({
        motivo: "entre de novo",
        equipe: "Leões",
        esperando: ["Da Dani"],
      });
      expect(await AsyncStorage.getItem(RASCUNHO)).toBe(DESENHO);
      expect(await AsyncStorage.getAllKeys()).not.toContain("prancheta:tatica:a1");
    }

    it("com a sessão ainda no aparelho, ela segue dentro, e a recusa que vier depois avisa", async () => {
      await fecharEReabrir("token");
      responderA("token", renovada());
      expect(await atualizarDeNovo("leoes")).toBeNull();
      await desenhar();
      await vencer();
      responderA("token", naoRenova());
      expect(await atualizarDeNovo("leoes")).toBe("entre_de_novo");
      await conferirAviso();
    });

    it.each([
      ["a sessão não se renova mais", () => responderA("token", naoRenova())],
      [
        "o banco não a aceita",
        () => {
          responderA("token", renovada());
          const { fazer } = noAr!;
          noAr!.fazer = async () => {
            const nova = await fazer();
            responderA("equipe", new Response("{}", { status: 401 }));
            return nova;
          };
        },
      ],
    ])("e se a primeira leitura já ouve que %s, também", async (_, recusar) => {
      await fecharEReabrir("token");
      await desenhar();
      recusar();
      expect(await criarLeitura({})()).toEqual({ estado: "fora", falha: "entre_de_novo" });
      await conferirAviso();
    });

    it("um pedido de sair que tenha ficado com a sessão no aparelho não vale", async () => {
      await abrirADaDani();
      await AsyncStorage.setItem("prancheta:equipe:quem-sai", "dani");
      expect(await atualizarDeNovo("leoes")).toBeNull();
      await desenhar();
      responderA("equipe", new Response("{}", { status: 401 }));
      expect(await atualizarDeNovo("leoes")).toBe("entre_de_novo");
      await conferirAviso();
    });

    it("já sem a sessão, a saída termina ao reabrir, sem aviso", async () => {
      await fecharEReabrir("logout");
      expect(await criarLeitura({})()).toEqual({ estado: "fora", falha: null });
      await semNinguem();
    });

    it("e quem entra de novo antes disso volta a ouvir a recusa que vier depois", async () => {
      await fecharEReabrir("logout");
      await entrar("dani");
      await desenhar();
      expect(await atualizarDeNovo("leoes")).toBeNull();
      await vencer();
      responderA("token", naoRenova());
      expect(await atualizarDeNovo("leoes")).toBe("entre_de_novo");
      await conferirAviso();
    });
  });
});
