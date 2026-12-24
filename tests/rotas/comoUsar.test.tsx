import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import type { Papel } from "@/dominio/equipe/papeis";
import type { Ponto } from "@/dominio/quadra/medidas";
import { esquecerCopias } from "@/infraestrutura/equipe/copiasSemLugar";
import { contarGravacao } from "@/infraestrutura/equipe/atualizar";
import { marcarTutorial } from "@/infraestrutura/aparelho/tutorial";
import { buscarPacote } from "@/compartilhado/lugar/pacote";
import { TATICAS_DE_EXEMPLO } from "@/features/exemplo/taticas";
import { EQUIPE, montarServidor, montarTatica } from "./servidorDeMentira";

/** O tutorial inteiro nas telas de verdade: da lista ao editor da tática que a pessoa guardou. */

jest.mock("@/infraestrutura/equipe/configuracao", () => ({ EQUIPE_LIGADA: true }));
jest.mock("@/infraestrutura/aparelho/conviteDeInstalar", () => ({
  cabeConvidarParaInstalar: jest.fn(async () => true),
  dispensarConviteDeInstalar: jest.fn(),
}));

// Do começo ao fim são muitas telas, e a lista continua montada por baixo.
jest.setTimeout(20_000);

const NOVO = "Novo por aqui?";
const CONTINUE = "Continue de onde parou";
const INSTALAR = "Deixe na tela inicial";
const TUTORIAL = "prancheta:tutorial";

let pagina: Awaited<ReturnType<typeof renderRouter>>;
const endereco = () => pagina.getPathnameWithParams();
const passar = (ms = 1000) => act(async () => jest.advanceTimersByTime(ms));
async function abrir(initialUrl: string) {
  pagina = await renderRouter("./app", { initialUrl });
  await passar();
  await passar();
}
async function tocar(name: string | RegExp, papel: "button" | "link" | "radio" = "button") {
  await passar();
  await fireEvent.press((await screen.findAllByRole(papel, { name })).at(-1)!);
  await passar();
}
const ha = (texto: string | RegExp) => screen.queryAllByText(texto).length > 0;
const ler = (chave: string) => AsyncStorage.getItem(chave);
const minhas = async () => {
  const chaves = (await AsyncStorage.getAllKeys()).filter((c) => c.startsWith("prancheta:tatica:"));
  return Promise.all(chaves.map(async (chave) => JSON.parse((await ler(chave))!)));
};

async function medirQuadra() {
  await fireEvent(screen.getAllByTestId("entorno").at(-1)!, "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 224, height: 236 } },
  });
}
/** Um dedo que vai de um ponto a outro, em metros, com a quadra a 10 px por metro. */
async function arrastar(area: string, de: Ponto, ate = de) {
  const alvo = screen.getAllByTestId(area).at(-1)!;
  const px = ([x, y]: Ponto) => [(x + 1.2) * 10, (y + 2) * 10] as const;
  const toque = ([pageX, pageY]: readonly [number, number]) => ({
    nativeEvent: { identifier: "0", locationX: px(de)[0], locationY: px(de)[1], pageX, pageY },
  });
  await passar();
  await fireEvent(alvo, "responderGrant", toque(px(de)));
  await fireEvent(alvo, "responderMove", toque(px(ate)));
  await fireEvent(alvo, "responderRelease", toque(px(ate)));
  await passar();
}

async function criarUmPasso() {
  await medirQuadra();
  await arrastar("area-de-arrasto", [3.5, 14], [6, 10]);
  await tocar("Dar a bola");
  await arrastar("area-de-toque", [16.5, 14]);
  await tocar("Pronto");
  expect(ha("Você criou um passo")).toBe(true);
}

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 21, 15) });
  esquecerCopias();
  contarGravacao();
  marcarTutorial("feito");
  await passar();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

/** As listas só ficam lidas quando o teste solta. */
function segurarALeitura() {
  const lerChaves = jest.mocked(AsyncStorage.getAllKeys).getMockImplementation()!;
  let liberar = () => {};
  const espera = new Promise<void>((pronto) => (liberar = pronto));
  jest.mocked(AsyncStorage.getAllKeys).mockImplementation(async () => {
    await espera;
    return lerChaves();
  });
  return {
    async soltar() {
      await act(async () => liberar());
      jest.mocked(AsyncStorage.getAllKeys).mockImplementation(lerChaves);
      await passar();
    },
  };
}

describe("na lista", () => {
  it("quem chega vê o convite do tutorial, e o de instalar só depois de dispensar", async () => {
    await abrir("/");
    expect(ha(NOVO)).toBe(true);
    expect(ha(INSTALAR)).toBe(false);
    await fireEvent.press(screen.getByRole("button", { name: "Dispensar" }));
    // O segundo de um toque duplo cairia no que subiu para o lugar.
    const [lista] = screen.container.queryAll(({ type }) => type === "RCTScrollView");
    expect(lista).toHaveStyle({ pointerEvents: "none" });
    await passar();
    expect(ha(NOVO)).toBe(false);
    expect(ha(INSTALAR)).toBe(true);
    expect(await ler(TUTORIAL)).toBe("dispensado");
    expect(ha("Como usar o app")).toBe(true);
  });

  it("quem saiu no meio continua de onde parou", async () => {
    await AsyncStorage.setItem(TUTORIAL, "treinar");
    await abrir("/");
    expect(ha(CONTINUE)).toBe(true);
    expect(ha("Parte 2 de 3 · Treinar")).toBe(true);
    expect(ha(INSTALAR)).toBe(false);
    await tocar(/Continue de onde parou/, "link");
    expect(ha("Para onde você vai?")).toBe(true);
    await tocar("Sair");
    expect(endereco()).toBe("/");
    expect(ha(CONTINUE)).toBe(true);
  });

  it("quem já usa o app não é novo, e acha o tutorial no fim da lista", async () => {
    await AsyncStorage.setItem("prancheta:posicao", "P");
    await abrir("/");
    expect(ha(NOVO)).toBe(false);
    await tocar("Como usar o app", "link");
    expect(screen.getByRole("radio", { name: "Pivô" })).toBeChecked();
  });

  it("na equipe ainda sem táticas não há lista para fechar", async () => {
    const servidor = montarServidor("dono");
    await servidor.entrar();
    await AsyncStorage.setItem(TUTORIAL, "feito");
    await abrir("/");
    expect(ha("A equipe ainda não tem táticas")).toBe(true);
    expect(ha("Como usar o app")).toBe(false);
  });

  describe("na equipe", () => {
    async function naEquipe(...nomes: string[]) {
      const servidor = montarServidor("editor");
      servidor.por(...nomes.map((nome, i) => montarTatica(`a${i}`, nome)));
      await servidor.entrar();
      return servidor.estado;
    }
    it("com táticas, o cartão continua quando se descobre que não há internet", async () => {
      const estado = await naEquipe("Saída nossa");
      await abrir("/");
      expect(ha(NOVO)).toBe(true);
      await screen.unmount();
      estado.falha = "sem_internet";
      contarGravacao();
      await abrir("/");
      expect(ha(/^Sem internet/)).toBe(true);
      expect(ha(NOVO)).toBe(true);
      // Instalar continua esperando a vez.
      await tocar("Dispensar");
      expect(ha(INSTALAR)).toBe(false);
    });

    it("sem nenhuma tática ainda, voltar à lista não mostra o cartão nem por um instante", async () => {
      await naEquipe();
      await abrir("/");
      expect(ha("A equipe ainda não tem táticas")).toBe(true);
      expect(ha(NOVO)).toBe(false);
      await screen.unmount();

      const { soltar } = segurarALeitura();
      await abrir("/");
      const enquantoLe = { vazia: ha("A equipe ainda não tem táticas"), cartao: ha(NOVO) };
      await soltar();
      expect(enquantoLe).toEqual({ vazia: false, cartao: false });
      expect(ha("A equipe ainda não tem táticas")).toBe(true);
      expect(ha(NOVO)).toBe(false);
    });
  });

  it("para quem acaba de entrar numa equipe, a primeira lista não mostra antes o que é do celular", async () => {
    const servidor = montarServidor("editor");
    await servidor.entrar();
    await abrir("/equipe");
    await (await buscarPacote()).mudarDeLugar(EQUIPE);
    const { soltar } = segurarALeitura();
    await act(async () => router.push("/"));
    const enquantoLe = { exemplo: ha(TATICAS_DE_EXEMPLO[0]!.nome), cartao: ha(NOVO) };
    await soltar();
    expect(enquantoLe).toEqual({ exemplo: false, cartao: false });
    expect(ha("A equipe ainda não tem táticas")).toBe(true);
  });

  it("a tática do tutorial não é de ninguém", async () => {
    await abrir("/");
    await fireEvent.changeText(screen.getByLabelText("Buscar tática"), "como usar");
    expect(screen.queryAllByRole("link", { name: /^Como usar(?! o app)/ })).toEqual([]);
    expect(ha(/^Nada/)).toBe(true);
    await screen.unmount();
    await abrir("/tatica/tutorial");
    expect(ha("Esta tática não está aqui")).toBe(true);
  });
});

async function assistir() {
  await medirQuadra();
  await tocar("Primeiro passo");
  for (let passo = 2; passo <= 3; passo++) {
    await passar(3000);
    await tocar("Próximo passo");
  }
  await passar(3000);
}

async function conferirResposta(resultado: string | RegExp, licao: string) {
  expect(ha(resultado)).toBe(true);
  expect(ha(licao)).toBe(true);
  await tocar("Continuar");
}

it("assiste, treina, e já pode parar sem ter criado nada", async () => {
  await abrir("/como-usar");
  await tocar("Ala esquerda", "radio");
  await tocar("Começar");
  expect(await ler("prancheta:posicao")).toBe("E");
  expect(await ler(TUTORIAL)).toBe("assistir");
  expect(ha("Amarelo é você, azul é a sua equipe e X é o adversário.")).toBe(true);
  expect(screen.queryAllByRole("button", { name: /^Opções/ })).toEqual([]);
  await assistir();
  await tocar("Agora treine");
  expect(await ler(TUTORIAL)).toBe("treinar");
  expect(screen.queryAllByRole("button", { name: /^Opções/ })).toEqual([]);
  await medirQuadra();
  // Com o roteador de teste as peças não andam, e a quadra só aceita o toque da primeira vez.
  await arrastar("area-de-toque", [6.6, 11]);
  await conferirResposta("Certo, a 0,6 m do combinado", "Até 2 m de distância conta como certo.");
  await tocar("Fico parado");
  await conferirResposta(
    "Certo, você fica parado",
    "Nem todo passo é de correr. Guardar o lugar também conta.",
  );
  await tocar("Fico parado");
  await conferirResposta(/do combinado$/, "Neste passo você corre até o fim da seta amarela.");
  expect(ha("Você já sabe estudar uma tática")).toBe(true);
  expect(await ler(TUTORIAL)).toBe("estudou");
  await tocar("Ver as táticas");
  expect(endereco()).toBe("/");
  expect(ha(CONTINUE)).toBe(false);
  // Treinar no tutorial não marca estudo nem cria nada.
  expect(new Set(await AsyncStorage.getAllKeys())).toEqual(
    new Set(["prancheta:posicao", TUTORIAL]),
  );
});

it("quem é do gol, ou não sabe, segue como ala esquerda sem gravar posição", async () => {
  await abrir("/como-usar");
  const comecar = screen.getByRole("button", { name: "Começar. Escolha antes a sua posição." });
  expect(comecar).toBeDisabled();
  // Ainda não há peça amarela na quadra.
  expect(ha("Você será a peça amarela na quadra.")).toBe(true);
  await tocar("Pivô", "radio");
  expect(ha("Você é a peça amarela na quadra.")).toBe(true);
  await tocar("Sou goleiro ou ainda não sei");
  await assistir();
  // No último passo só E corre.
  expect(ha("Passo 3 de 3")).toBe(true);
  expect(ha("Você corre")).toBe(true);
  expect(await ler("prancheta:posicao")).toBeNull();
});

describe("recarregar", () => {
  async function recarregar() {
    await screen.unmount();
    await abrir("/como-usar");
    await medirQuadra();
  }

  it("quem tem posição e segue sem dizer qual continua como ala esquerda até o fim", async () => {
    await AsyncStorage.setItem("prancheta:posicao", "P");
    await abrir("/como-usar?recomecar=sim");
    await tocar("Sou goleiro ou ainda não sei");
    await recarregar();
    await assistir();
    await tocar("Agora treine");
    const souE = () => screen.getByRole("img", { name: /^Você é E, ala esquerda/ });
    souE();
    await recarregar();
    souE();
    for (let passo = 1; passo <= 3; passo++) {
      await tocar("Fico parado");
      await tocar("Continuar");
    }
    await recarregar();
    souE();
    await tocar("Aprender a criar");
    await recarregar();
    await criarUmPasso();
    expect(await ler("prancheta:posicao")).toBe("P");
    // Quem recomeça e diz a posição volta a ser ela.
    await screen.unmount();
    await abrir("/como-usar?recomecar=sim");
    await tocar("Começar");
    await recarregar();
    await assistir();
    await tocar("Agora treine");
    screen.getByRole("img", { name: /^Você é P, pivô/ });
  });

  it("no fim de Treinar continua no fim de Treinar", async () => {
    await AsyncStorage.setItem(TUTORIAL, "estudou");
    await abrir("/como-usar");
    expect(ha("Você já sabe estudar uma tática")).toBe(true);
    expect(ha("Como usar · parte 2 de 3")).toBe(true);
    await tocar("Aprender a criar");
    expect(ha("Arraste a peça amarela para onde você vai correr.")).toBe(true);
    expect(await ler(TUTORIAL)).toBe("criar");
  });

  it("com o passo criado e não guardado, volta ao começo de Criar, e a lista não chama de volta", async () => {
    await AsyncStorage.setItem(TUTORIAL, "criar");
    await abrir("/como-usar");
    await criarUmPasso();
    await recarregar();
    expect(ha("Arraste a peça amarela para onde você vai correr.")).toBe(true);
    await tocar("Sair");
    expect(ha(CONTINUE)).toBe(false);
    expect(await ler(TUTORIAL)).toBe("feito");
  });
});

describe("guardar o passo", () => {
  beforeEach(() => AsyncStorage.setItem(TUTORIAL, "criar"));

  it("cria uma tática da pessoa, uma vez só, e abre o editor nela", async () => {
    await AsyncStorage.setItem(
      "prancheta:tatica:m1",
      JSON.stringify(montarTatica("m1", "Minha tática")),
    );
    await abrir("/como-usar");
    await criarUmPasso();
    expect(await ler(TUTORIAL)).toBe("feito");
    expect(await minhas()).toHaveLength(1);
    const guardar = screen.getByRole("button", { name: "Guardar e continuar" });
    await fireEvent.press(guardar);
    await fireEvent.press(guardar);
    await passar();
    const nova = (await minhas()).find(({ id }) => id !== "m1");
    expect(await minhas()).toHaveLength(2);
    expect(nova.nome).toBe("Minha tática 2");
    expect(nova.variantes[0].desenho.passos).toEqual([
      { texto: "", movimentos: { E: { ate: [6, 10] } }, bola: "D" },
    ]);
    expect(endereco()).toBe(`/tatica/${nova.id}/editar`);
  });

  it("Ver as táticas sai sem gravar", async () => {
    await abrir("/como-usar");
    await criarUmPasso();
    await tocar("Ver as táticas");
    expect(endereco()).toBe("/");
    expect(await minhas()).toEqual([]);
  });

  it("se o aparelho não guarda, diz e deixa tentar de novo", async () => {
    await abrir("/como-usar");
    await criarUmPasso();
    const gravar = jest.mocked(AsyncStorage.setItem).getMockImplementation()!;
    jest.mocked(AsyncStorage.setItem).mockRejectedValue(new Error("cheio"));
    await tocar("Guardar e continuar");
    jest.mocked(AsyncStorage.setItem).mockImplementation(gravar);
    expect(ha(/O aparelho não guardou/)).toBe(true);
    expect(endereco()).toBe("/como-usar");
    await tocar("Guardar e continuar");
    expect(await minhas()).toHaveLength(1);
  });

  async function naEquipe(papel: Papel, antesDeGravar = async () => {}) {
    const servidor = montarServidor(papel);
    const { conteudoDe } = servidor.servidor;
    servidor.servidor.conteudoDe = (pessoaId) => {
      const conteudo = conteudoDe(pessoaId);
      const gravarTatica: typeof conteudo.gravarTatica = async (...pedido) => {
        await antesDeGravar();
        return conteudo.gravarTatica(...pedido);
      };
      return { ...conteudo, gravarTatica };
    };
    servidor.por(montarTatica("a1", "Saída nossa"));
    await servidor.entrar();
    await abrir("/");
    await act(async () => router.push("/como-usar"));
    await passar();
    await criarUmPasso();
    return servidor.estado;
  }

  /** A resposta de gravar só chega quando o teste solta. */
  async function guardarComRedeRuim() {
    let soltar = () => {};
    const espera = new Promise<void>((pronto) => (soltar = pronto));
    const estado = await naEquipe("editor", () => espera);
    await tocar("Guardar e continuar");
    return {
      estado,
      async soltar() {
        await act(async () => soltar());
        await passar();
        await passar();
      },
    };
  }
  const PENDENTE = "Você criou Minha tática";

  it("na equipe, avisa que é nela, e só grava quando a pessoa pede", async () => {
    const estado = await naEquipe("editor");
    expect(ha("Quer guardar na sua equipe e continuar a tática daqui?")).toBe(true);
    expect(estado.gravadas).toEqual([]);
    await tocar("Guardar e continuar");
    expect(estado.gravadas).toMatchObject([{ documento: { nome: "Minha tática" } }]);
    expect(await minhas()).toEqual([]);
  });

  it("com a rede ruim, diz que está guardando, e só então abre o editor", async () => {
    const { estado, soltar } = await guardarComRedeRuim();
    expect(ha("Guardando…")).toBe(true);
    await tocar("Guardando…");
    expect(endereco()).toBe("/como-usar");
    await soltar();
    expect(estado.gravadas).toHaveLength(1);
    expect(endereco()).toMatch(/^\/tatica\/.+\/editar$/);
  });

  it.each([
    ["por Ver as táticas", () => tocar("Ver as táticas")],
    [
      "pelo voltar do navegador",
      async () => {
        await act(async () => router.back());
        await passar();
      },
    ],
  ])("quem sai %s enquanto guarda não é levado ao editor depois", async (_, sair) => {
    const { estado, soltar } = await guardarComRedeRuim();
    await sair();
    expect(endereco()).toBe("/");
    // Até a equipe confirmar, está no aparelho, e a lista diz.
    expect(ha(PENDENTE)).toBe(true);
    await soltar();
    expect(endereco()).toBe("/");
    expect(estado.gravadas).toHaveLength(1);
    // Quem tocar nela para enviar, já enviada, não faz outra.
    await tocar(/^Você criou Minha tática/);
    expect(estado.gravadas).toHaveLength(1);
    expect(ha(PENDENTE)).toBe(false);
    expect(ha("Minha tática")).toBe(true);
  });

  it("a recusa que chega depois da saída fica na lista, para enviar de novo", async () => {
    const { estado, soltar } = await guardarComRedeRuim();
    await tocar("Ver as táticas");
    estado.recusa = "sem_internet";
    await soltar();
    expect(endereco()).toBe("/");
    expect(estado.gravadas).toEqual([]);
    expect(ha(PENDENTE)).toBe(true);
    expect(ha("A equipe ainda não vê. Toque para enviar.")).toBe(true);
    estado.recusa = null;
    await tocar(/^Você criou Minha tática/);
    expect(estado.gravadas).toHaveLength(1);
    expect(ha(PENDENTE)).toBe(false);
  });

  it("na equipe, quem não cria táticas só volta para elas", async () => {
    const estado = await naEquipe("atleta");
    expect(ha("É assim que se monta uma tática, um passo de cada vez.")).toBe(true);
    expect(screen.queryByRole("button", { name: "Guardar e continuar" })).toBeNull();
    await tocar("Ver as táticas");
    expect(endereco()).toBe("/");
    expect(estado.gravadas).toEqual([]);
  });
});
