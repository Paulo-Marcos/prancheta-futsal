import AsyncStorage from "@react-native-async-storage/async-storage";

const CHAVE = "prancheta:tutorial";
/** Um app recém-aberto: o que ele lembra sem o aparelho não vem de outro teste. */
function abrirApp() {
  jest.resetModules();
  const guardado = jest.requireMock<typeof AsyncStorage>(
    "@react-native-async-storage/async-storage",
  );
  return { ...jest.requireActual<typeof import("./tutorial")>("./tutorial"), guardado };
}

const esperarGravacao = () => new Promise((pronto) => setTimeout(pronto, 0));

afterEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

describe("quem é novo", () => {
  it("quem ainda não fez nada no app, ou só dispensou o convite de instalar", async () => {
    const { guardado, lerTutorial } = abrirApp();
    expect(await lerTutorial()).toBe("novo");
    await guardado.setItem("prancheta:convite-de-instalar", "1");
    expect(await lerTutorial()).toBe("novo");
  });

  it.each([
    ["criou uma tática", "prancheta:tatica:minha"],
    ["marcou um estudo", "prancheta:estudo:diagonal"],
    ["arquivou", "prancheta:arquivada:diagonal"],
    ["montou um treino", "prancheta:treino:t1"],
    ["disse a posição", "prancheta:posicao"],
  ])("não é quem já %s", async (_, chave) => {
    const { guardado, lerTutorial } = abrirApp();
    await guardado.setItem(chave, "1");
    expect(await lerTutorial()).toBe("fora");
  });

  it("se o aparelho não deixa ler, convida: o pior é um cartão a mais", async () => {
    const { guardado, lerTutorial } = abrirApp();
    jest.spyOn(guardado, "getItem").mockRejectedValue(new Error("bloqueado"));
    jest.spyOn(guardado, "getAllKeys").mockRejectedValue(new Error("bloqueado"));
    expect(await lerTutorial()).toBe("novo");
  });
});

describe("onde a pessoa parou", () => {
  it.each(["assistir", "treinar", "criar"] as const)("lembra que foi em %s", async (parte) => {
    const antes = abrirApp();
    antes.marcarTutorial(parte);
    expect(antes.verTutorial()).toBe(parte);
    await antes.guardado.setItem("prancheta:posicao", "P");
    expect(await antes.lerTutorial()).toBe(parte);
    expect(await antes.guardado.getItem(CHAVE)).toBe(parte);
  });

  it.each(["feito", "estudou", "estudou sem posição", "dispensado", "constructor", '{"parte":2}'])(
    "com %j guardado, não convida",
    async (valor) => {
      const { guardado, lerTutorial } = abrirApp();
      await guardado.setItem(CHAVE, valor);
      expect(await lerTutorial()).toBe("fora");
    },
  );

  it("o que o aparelho não guardou vale até recarregar", async () => {
    const { guardado, marcarTutorial, lerTutorial } = abrirApp();
    jest.spyOn(guardado, "setItem").mockRejectedValue(new Error("cheio"));
    marcarTutorial("dispensado");
    expect(await lerTutorial()).toBe("fora");
  });

  it("com o aparelho cheio, o que havia nele não desfaz o que a pessoa marcou nesta visita", async () => {
    const { guardado, marcarTutorial, lerTutorial, lerParada } = abrirApp();
    await guardado.setItem(CHAVE, "treinar");
    jest.spyOn(guardado, "setItem").mockRejectedValue(new Error("cheio"));
    marcarTutorial("dispensado");
    expect(await lerTutorial()).toBe("fora");
    await esperarGravacao();
    expect(await lerTutorial()).toBe("fora");
    marcarTutorial("criar");
    await esperarGravacao();
    expect((await lerParada()).onde).toBe("criar");
  });

  it("vale o que outra aba marcou depois do que esta não conseguiu guardar", async () => {
    const { guardado, marcarTutorial, lerTutorial } = abrirApp();
    await guardado.setItem(CHAVE, "treinar");
    const gravar = jest.mocked(guardado.setItem).getMockImplementation()!;
    jest.mocked(guardado.setItem).mockRejectedValue(new Error("cheio"));
    marcarTutorial("dispensado");
    await esperarGravacao();
    jest.mocked(guardado.setItem).mockImplementation(gravar);
    await guardado.setItem(CHAVE, "criar");
    expect(await lerTutorial()).toBe("criar");
    await guardado.setItem(CHAVE, "treinar");
    expect(await lerTutorial()).toBe("treinar");
  });

  it.each([
    [null, null],
    ["assistir", "assistir"],
    ["criar", "criar"],
    ["estudou", "estudou"],
    ["feito", "feito"],
    ["dispensado", null],
    ["{{{", null],
  ])("com %j guardado, o tutorial aberto de novo segue de %j", async (valor, onde) => {
    const { guardado, lerParada } = abrirApp();
    if (valor !== null) await guardado.setItem(CHAVE, valor);
    expect(await lerParada()).toEqual({ onde, semPosicao: false });
  });

  it("lembra que a pessoa seguiu sem dizer a posição, e isso não muda a parte", async () => {
    const { marcarTutorial, verTutorial, lerTutorial, lerParada } = abrirApp();
    marcarTutorial("treinar", { semPosicao: true });
    expect(verTutorial()).toBe("treinar");
    expect(await lerTutorial()).toBe("treinar");
    expect(await lerParada()).toEqual({ onde: "treinar", semPosicao: true });
  });

  it("uma leitura que começou antes de marcar não desfaz a marca", async () => {
    const { marcarTutorial, lerTutorial, verTutorial } = abrirApp();
    const lendo = lerTutorial();
    marcarTutorial("treinar");
    await lendo;
    expect(verTutorial()).toBe("treinar");
  });
});

describe("antes do primeiro desenho da página", () => {
  type Estilo = { id: string; textContent: string; remove: () => void };
  /** Roda o texto como o navegador rodaria. Devolve os estilos que ficaram. */
  function abrirPagina(guardado: Record<string, string> | null) {
    const { PREPARAR_O_TUTORIAL, mostrarOCartaoDoTutorial } = abrirApp();
    const estilos: Estilo[] = [];
    const pagina = {
      createElement: (): Estilo => ({
        id: "",
        textContent: "",
        remove: () => void estilos.splice(0),
      }),
      getElementById: (id: string) => estilos.find((estilo) => estilo.id === id) ?? null,
      head: { appendChild: (estilo: Estilo) => estilos.push(estilo) },
    };
    Object.assign(globalThis, { document: pagina });
    const aparelho =
      guardado &&
      Object.assign(Object.create({ getItem: (c: string) => guardado[c] ?? null }), guardado);
    new Function("localStorage", "document", PREPARAR_O_TUTORIAL)(aparelho, pagina);
    return { estilos, mostrarOCartaoDoTutorial };
  }
  afterEach(() => Reflect.deleteProperty(globalThis, "document"));

  const textos = (guardado: Record<string, string> | null) =>
    abrirPagina(guardado).estilos.map(({ textContent }) => textContent);
  const SEM_CARTAO = ["#cartao-do-tutorial{display:none!important}"];

  it("quem chega vê o cartão já na página, e com o aparelho fechado ela não quebra", () => {
    expect(textos({})).toEqual([]);
    expect(textos({ "prancheta:convite-de-instalar": "1" })).toEqual([]);
    expect(textos(null)).toEqual([]);
  });

  it("quem já usa, já fez ou dispensou não o vê nem por um instante", () => {
    expect(textos({ "prancheta:posicao": "P" })).toEqual(SEM_CARTAO);
    expect(textos({ "prancheta:tatica:x": "{}" })).toEqual(SEM_CARTAO);
    expect(textos({ [CHAVE]: "feito" })).toEqual(SEM_CARTAO);
    expect(textos({ [CHAVE]: "dispensado" })).toEqual(SEM_CARTAO);
  });

  it("para quem parou no meio guarda o lugar do cartão, até a lista dizer onde foi", () => {
    const { estilos, mostrarOCartaoDoTutorial } = abrirPagina({
      [CHAVE]: "treinar",
      "prancheta:posicao": "P",
    });
    const GUARDA_O_LUGAR = ["#cartao-do-tutorial{visibility:hidden}"];
    expect(estilos.map(({ textContent }) => textContent)).toEqual(GUARDA_O_LUGAR);
    mostrarOCartaoDoTutorial();
    expect(estilos).toEqual([]);
    expect(textos({ [CHAVE]: "treinar sem posição" })).toEqual(GUARDA_O_LUGAR);
    expect(textos({ [CHAVE]: "estudou sem posição" })).toEqual(SEM_CARTAO);
  });

  it("no app nativo não há página para mexer", () => {
    expect(() => abrirApp().mostrarOCartaoDoTutorial()).not.toThrow();
  });
});
