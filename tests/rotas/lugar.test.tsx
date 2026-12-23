import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import type { Papel } from "@/dominio/equipe/papeis";
import { escreverLink } from "@/dominio/link/link";
import type { Treino } from "@/dominio/treino/treino";
import { TREINO as BASE } from "@/features/calendario/calendarioDeTeste";
import { contarOQueFaltou } from "@/features/levar/frases";
import { cabeConvidarParaInstalar } from "@/infraestrutura/aparelho/conviteDeInstalar";
import type { Faltou } from "@/infraestrutura/equipe/levar";
import { guardarRascunho } from "@/infraestrutura/equipe/rascunhos";
import { esquecerCopias } from "@/infraestrutura/equipe/copiasSemLugar";
import { ligarServidor } from "@/infraestrutura/equipe/ligacao";
import { contarGravacao } from "@/infraestrutura/equipe/atualizar";
import { EQUIPE, montarServidor, montarTatica } from "./servidorDeMentira";

/** As telas de verdade, com o roteador e o aparelho, para cada papel e em cada lugar. */

jest.mock("@/infraestrutura/equipe/configuracao", () => ({ EQUIPE_LIGADA: true }));
jest.mock("@/infraestrutura/aparelho/conviteDeInstalar", () => ({
  cabeConvidarParaInstalar: jest.fn(async () => false),
  dispensarConviteDeInstalar: jest.fn(),
}));
// Sem o endereço do banco, o app não tem de onde trazer as telas. As que se abrem aqui não são delas.
jest.mock("@/features/equipe/buscarTelas", () => ({
  buscarTelas: async () => ({ TelaDeEquipe: () => null }),
}));

const EXEMPLO = "Escanteio com bloqueio";
const TREINO: Treino = { ...BASE, id: "t1", roteiro: [] };
let pagina: Awaited<ReturnType<typeof renderRouter>>;
const endereco = () => pagina.getPathnameWithParams();
const passar = (ms = 1000) => act(async () => jest.advanceTimersByTime(ms));

async function abrir(initialUrl: string) {
  pagina = await renderRouter("./app", { initialUrl });
  await passar();
  await passar();
}
type Alvo = "button" | "switch" | "radio" | "link" | "checkbox";
async function tocar(name: string | RegExp, papel: Alvo = "button") {
  await passar();
  await fireEvent.press((await screen.findAllByRole(papel, { name })).at(-1)!);
  await passar();
}
const ha = (nome: string | RegExp, papel: Alvo = "button") =>
  screen.queryAllByRole(papel, { name: nome }).length > 0;
const guardado = async (inicio: string) =>
  (await AsyncStorage.getAllKeys()).filter((chave) => chave.startsWith(inicio));
const lerJson = async (chave: string) => JSON.parse((await AsyncStorage.getItem(chave))!);

async function comEquipe(papel: Papel) {
  const servidor = montarServidor(papel);
  servidor.por(montarTatica("a1", "Saída nossa"), TREINO);
  await servidor.entrar();
  return servidor;
}
const plantarLocal = (id: string, nome: string) =>
  AsyncStorage.setItem(`prancheta:tatica:${id}`, JSON.stringify(montarTatica(id, nome)));

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 21, 15) });
  esquecerCopias();
  contarGravacao();
  await AsyncStorage.clear();
});
afterEach(() => jest.useRealTimers());

describe("onde a pessoa está", () => {
  it("quem não entrou não vê seletor nenhum, e tem os exemplos", async () => {
    await abrir("/");
    expect(screen.getByText(EXEMPLO)).toBeOnTheScreen();
    expect(ha(/Trocar$/)).toBe(false);
  });

  it("na equipe vê as dela, sem exemplo; em Só neste celular, as suas, e fica lembrado", async () => {
    await comEquipe("dono");
    await plantarLocal("m1", "Só minha");
    await abrir("/");
    expect(screen.getByText("Saída nossa")).toBeOnTheScreen();
    expect(screen.queryByText(EXEMPLO)).toBeNull();
    expect(screen.queryByText("Só minha")).toBeNull();
    await tocar("Equipe Leões. Trocar");
    expect(screen.getAllByLabelText("Ver táticas de")[0]).toBeOnTheScreen();
    expect(ha(/^Só neste celular.*1 tática, ninguém mais vê/, "radio")).toBe(true);
    await tocar(/^Só neste celular/, "radio");
    expect(screen.getByText("Só minha")).toBeOnTheScreen();
    expect(screen.getByText(EXEMPLO)).toBeOnTheScreen();
    expect(screen.queryByText("Saída nossa")).toBeNull();
    await screen.unmount();
    await abrir("/treinos");
    await tocar(/^Só neste celular\. Trocar$/);
    expect(screen.getAllByLabelText("Ver treinos de")[0]).toBeOnTheScreen();
  });

  it("o filtro de um lugar não vai para o outro", async () => {
    await comEquipe("dono");
    await abrir("/");
    await fireEvent.changeText(screen.getByLabelText("Buscar tática"), "Saída");
    await tocar("Equipe Leões. Trocar");
    await tocar(/^Só neste celular/, "radio");
    expect(screen.getByLabelText("Buscar tática").props.value).toBe("");
  });

  it("um endereço de Só neste celular abre lá, mesmo com a pessoa na equipe", async () => {
    await comEquipe("atleta");
    await plantarLocal("m1", "Só minha");
    await abrir("/tatica/m1");
    expect(screen.getByText("Só minha")).toBeOnTheScreen();
    expect(screen.queryByText("Esta tática não está aqui")).toBeNull();
    await tocar(/^Opções/);
    expect(ha("Editar", "link") || ha("Editar")).toBe(true);
  });
});

describe("o que cada papel vê", () => {
  it.each([
    ["dono", true],
    ["editor", true],
    ["atleta", false],
  ] as const)("%s: criar, editar e arquivar: %s", async (papel, pode) => {
    await comEquipe(papel);
    await abrir("/");
    expect(ha("Criar tática")).toBe(pode);
    await screen.unmount();
    await abrir("/treinos");
    expect(ha("Marcar treino", "link")).toBe(pode);
    await screen.unmount();
    await abrir("/tatica/a1");
    await tocar(/^Opções/);
    expect(ha(/^Arquivar/)).toBe(pode);
    expect(ha(/^Editar/) || ha(/^Editar/, "link")).toBe(pode);
    expect(screen.queryByText("0 de 3") !== null).toBe(pode);
    expect(ha("Já estudei", "switch")).toBe(true);
    expect(ha(/^Compartilhar/)).toBe(true);
  });

  it.each(["/tatica/a1/editar", "/tatica/a1/detalhes", "/treinos/t1/editar", "/treinos/novo"])(
    "o endereço %s não deixa o atleta editar",
    async (rota) => {
      const { estado } = await comEquipe("atleta");
      await abrir(rota);
      expect(endereco()).not.toBe(rota);
      expect(ha(/^(Salvar|Concluir|Montar)/)).toBe(false);
      expect(estado.gravadas).toEqual([]);
    },
  );

  it("sem ler agora, não diz quantas estudaram", async () => {
    const { estado } = await comEquipe("dono");
    await abrir("/");
    await screen.unmount();
    contarGravacao();
    estado.falha = "sem_internet";
    await abrir("/tatica/a1");
    await tocar(/^Opções/);
    expect(screen.queryByText("0 de 3")).toBeNull();
    expect(screen.getByText("Quem")).toBeOnTheScreen();
  });

  it("quem falta estudar vem primeiro", async () => {
    const { estado } = await comEquipe("editor");
    estado.copia.estudos = [
      { taticaId: "a1", pessoaId: "Ale" },
      // Quem já saiu da equipe não conta.
      { taticaId: "a1", pessoaId: "saiu" },
    ];
    await abrir("/tatica/a1");
    await tocar(/^Opções/);
    await tocar(/1 de 3/);
    expect(screen.getByText("1 de 3 já estudou.")).toBeOnTheScreen();
    const nomes = screen.getAllByText(/^(Dani|Edi|Ale)$/).map(({ props }) => props.children);
    expect(nomes).toEqual(["Dani", "Edi", "Ale"]);
  });
});

describe("mudar na equipe", () => {
  const RASCUNHO = `prancheta:equipe:rascunho:${EQUIPE}:Edi:tatica:a1`;
  async function editarNome(nome: string) {
    await abrir("/tatica/a1/detalhes");
    await fireEvent.changeText(screen.getByLabelText("Nome"), nome);
    await passar();
  }

  it("o que se escreve já está no aparelho antes de salvar, e sai dele quando o servidor confirma", async () => {
    const { estado } = await comEquipe("editor");
    const partida = estado.copia.taticas[0]!.revisao;
    await editarNome("Saída 3-1");
    expect(await lerJson(RASCUNHO)).toMatchObject({
      pronto: false,
      revisao: partida,
      registro: { nome: "Saída 3-1" },
    });
    await tocar("Salvar tática");
    expect(estado.gravadas).toMatchObject([{ documento: { nome: "Saída 3-1" }, revisao: partida }]);
    expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
    expect(endereco()).toBe("/tatica/a1");
  });

  it("sem internet espera na lista, e um toque envia", async () => {
    const { estado } = await comEquipe("editor");
    await editarNome("Saída 3-1");
    estado.falha = "sem_internet";
    await tocar("Salvar tática");
    expect(screen.getByText("Sem internet para salvar")).toBeOnTheScreen();
    await tocar("Deixar para depois");
    expect(endereco()).toBe("/");
    expect(screen.getByText("Você mudou Saída 3-1")).toBeOnTheScreen();
    estado.falha = null;
    await tocar(/^Você mudou Saída 3-1/);
    expect(estado.gravadas).toHaveLength(1);
    expect(screen.queryByText(/^Você mudou/)).toBeNull();
    expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
  });

  it("fechar o app no meio: a lista oferece continuar, e a edição volta de onde parou", async () => {
    await comEquipe("editor");
    await editarNome("Pela metade");
    await screen.unmount();
    await abrir("/");
    await tocar(/^Você estava mudando Pela metade/);
    expect(endereco()).toBe("/tatica/a1/editar?continuar=sim");
    expect(ha("Concluir")).toBe(true);
    await screen.unmount();
    await abrir("/tatica/a1/detalhes");
    expect(screen.getByText("Você tem uma mudança que a equipe não viu")).toBeOnTheScreen();
    await tocar("Continuar a minha");
    expect(screen.getByLabelText("Nome").props.value).toBe("Pela metade");
  });

  it("descartar a mudança pede confirmação, e a edição parte do que a equipe tem agora", async () => {
    const { estado } = await comEquipe("editor");
    await editarNome("Pela metade");
    await screen.unmount();
    contarGravacao();
    Object.assign(estado.copia.taticas[0]!, {
      documento: montarTatica("a1", "Da Dani"),
      revisao: "nova",
    });
    await abrir("/");
    await screen.unmount();
    await abrir("/tatica/a1/detalhes");
    await tocar("Descartar a minha");
    await tocar("Voltar");
    expect(await lerJson(RASCUNHO)).toMatchObject({ registro: { nome: "Pela metade" } });
    await tocar("Descartar a minha");
    await tocar("Descartar de vez");
    expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
    expect(screen.getByLabelText("Nome").props.value).toBe("Da Dani");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Minha outra");
    await tocar("Salvar tática");
    expect(estado.gravadas).toMatchObject([
      { documento: { nome: "Minha outra" }, revisao: "nova" },
    ]);
  });

  it("o treino também pergunta antes de continuar", async () => {
    await comEquipe("editor");
    await abrir("/treinos/t1/editar");
    await fireEvent.changeText(screen.getByLabelText("Foco do treino"), "Só meu");
    await passar();
    await screen.unmount();
    await abrir("/treinos/t1/editar");
    expect(screen.getByText("Você tem uma mudança que a equipe não viu")).toBeOnTheScreen();
    await tocar("Continuar a minha");
    expect(screen.getByLabelText("Foco do treino").props.value).toBe("Só meu");
  });

  it("desfazer tudo o que se escreveu não deixa nada por enviar", async () => {
    await comEquipe("editor");
    await editarNome("Outro");
    expect(await guardado("prancheta:equipe:rascunho:")).toHaveLength(1);
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Saída nossa");
    await passar();
    expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
  });

  it("outra pessoa entrou em outra aba: não grava em nome dela, e diz", async () => {
    const { estado, porDentro } = await comEquipe("dono");
    await abrir("/tatica/a1/detalhes");
    await porDentro("Edi");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Da Dani");
    await tocar("Salvar tática");
    expect(estado.gravadas).toEqual([]);
    expect(screen.getByText("Outra pessoa entrou neste celular")).toBeOnTheScreen();
    expect(
      screen.getByText(
        "A sua mudança não foi para a equipe, porque sairia no nome de quem entrou agora. Ela pode ficar só neste celular.",
      ),
    ).toBeOnTheScreen();
    await tocar("Guardar só neste celular");
    expect(await lerJson("prancheta:tatica:a1")).toMatchObject({ nome: "Da Dani" });
    expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
  });

  describe("o código que fala com a equipe não chegou", () => {
    const rede = jest.fn();
    const deVerdade = global.fetch;
    beforeEach(() => void (global.fetch = rede));
    afterEach(() => void (global.fetch = deVerdade));

    it.each([
      [
        "o site responde: não é a internet",
        () => Promise.resolve({ ok: true }),
        "Faltou baixar uma parte do app",
      ],
      ["nada responde", () => Promise.reject(new TypeError()), "Sem internet para salvar"],
      ["a resposta não serve", () => Promise.resolve({ ok: false }), "Sem internet para salvar"],
    ])("%s, e a mudança fica guardada", async (_, responder, titulo) => {
      await comEquipe("editor");
      await editarNome("Do Edi");
      rede.mockReset().mockImplementation(responder);
      ligarServidor(() => Promise.reject(new Error("o arquivo não veio")));
      await tocar("Salvar tática");
      expect(screen.getByText(titulo)).toBeOnTheScreen();
      expect(rede).toHaveBeenCalledWith("/", expect.objectContaining({ method: "HEAD" }));
      expect(await guardado("prancheta:equipe:rascunho:")).toHaveLength(1);
    });

    /** O site responde, e o código não vem até o teste deixar. Ninguém sabe se saiu versão nova. */
    async function semOCodigo({ comCopia = true } = {}) {
      const { servidor } = await comEquipe("editor");
      await plantarLocal("m1", "Só minha");
      if (comCopia) {
        await abrir("/");
        await screen.unmount();
      }
      contarGravacao();
      rede.mockReset().mockResolvedValue({ ok: true });
      ligarServidor(() => Promise.reject(new Error("o arquivo não veio")));
      return () => ligarServidor(async () => servidor);
    }
    const FECHE = /feche o app e abra outra vez/;
    const conferirQueNaoAfirma = () => {
      expect(screen.getByText(FECHE)).toBeOnTheScreen();
      expect(screen.queryByText(/foi atualizado|problema é nosso|Sem internet/)).toBeNull();
    };

    it("ao salvar, tenta de novo primeiro, e a que falhou só uma vez sobe", async () => {
      const chegar = await semOCodigo();
      await editarNome("Do Edi");
      await tocar("Salvar tática");
      conferirQueNaoAfirma();
      expect(
        screen.getByText(
          "A mudança está guardada neste celular. Tente de novo. Se continuar assim, feche o app e abra outra vez.",
        ),
      ).toBeOnTheScreen();
      chegar();
      await tocar("Tentar de novo");
      expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
      expect(screen.getByText("Do Edi")).toBeOnTheScreen();
    });

    it.each(["/", "/treinos"])(
      "a faixa de %s diz o que fazer, com a lista embaixo",
      async (rota) => {
        await semOCodigo();
        await abrir(rota);
        expect(
          screen.getByText(
            "Não deu para atualizar. Se continuar assim, feche o app e abra outra vez.",
          ),
        ).toBeOnTheScreen();
        conferirQueNaoAfirma();
      },
    );

    it.each(["/", "/treinos", "/tatica/a1", "/treinos/t1"])(
      "sem cópia, %s diz que a equipe não abriu, e tentar de novo a abre",
      async (rota) => {
        const chegar = await semOCodigo({ comCopia: false });
        await abrir(rota);
        expect(screen.getByText("A equipe não abriu")).toBeOnTheScreen();
        conferirQueNaoAfirma();
        chegar();
        await tocar("Tentar de novo");
        expect(screen.queryByText("A equipe não abriu")).toBeNull();
      },
    );

    it("Levar também, e tentar de novo mostra o que há para levar", async () => {
      const chegar = await semOCodigo();
      await abrir("/levar");
      expect(screen.getByText("A equipe não abriu")).toBeOnTheScreen();
      expect(screen.getByText(/O que é seu continua aqui\./)).toBeOnTheScreen();
      conferirQueNaoAfirma();
      chegar();
      await tocar("Tentar de novo");
      expect(ha(/^Só minha/, "checkbox")).toBe(true);
    });

    it("se faltar no meio de levar, diz por que não foi", () => {
      const envio = { de: "m1", tipo: "tatica", nome: "Só minha" } as Faltou;
      expect(contarOQueFaltou([envio], [{ ...envio, porQue: "app_mudou" }])).toBe(
        "Só minha não foi, porque faltou baixar uma parte do app.",
      );
    });
  });

  it("o papel mudou no meio: diz isso", async () => {
    const { estado } = await comEquipe("editor");
    await editarNome("Do Edi");
    estado.recusa = "sem_permissao";
    estado.equipes = [{ ...estado.equipes[0]!, meuPapel: "atleta" }];
    await tocar("Salvar tática");
    expect(screen.getByText("Você não pode mais mudar a equipe")).toBeOnTheScreen();
    expect(screen.getByText(/^O seu papel nela mudou\./)).toBeOnTheScreen();
  });

  it.each([
    [
      "só cancelaram",
      {},
      "Dani cancelou este treino",
      /^Foi às \d+h, enquanto você editava\. Se trocar pela sua versão, o treino continua cancelado\.$/,
    ],
    [
      "cancelaram e mudaram",
      { local: "Outra quadra" },
      "Dani mudou este treino",
      /O treino foi cancelado, e continua cancelado/,
    ],
  ])(
    "%s o treino: a pessoa sabe antes de trocar, e ele continua cancelado",
    async (_, mais, titulo, texto) => {
      const { estado } = await comEquipe("editor");
      await abrir("/treinos/t1/editar");
      await fireEvent.changeText(screen.getByLabelText("Foco do treino"), "Do Edi");
      Object.assign(estado.copia.treinos[0]!, {
        documento: { ...TREINO, ...mais, cancelado: true },
        revisao: "nova",
      });
      estado.recusa = "mudou_no_servidor";
      await tocar("Salvar treino");
      expect(screen.getByText(titulo)).toBeOnTheScreen();
      expect(screen.getByText(texto)).toBeOnTheScreen();
      estado.recusa = null;
      await tocar("Trocar pela minha");
      expect(estado.gravadas).toMatchObject([
        { documento: { foco: "Do Edi", cancelado: true }, revisao: "nova" },
      ]);
    },
  );

  it.each([
    ["sem_permissao", "A equipe não aceitou esta mudança"],
    ["documento_invalido", "A equipe não aceitou esta tática"],
    ["limite_atingido", "A equipe já tem 500 táticas"],
  ] as const)("%s: diz, e o que a pessoa fez fica com ela", async (recusa, titulo) => {
    const { estado } = await comEquipe("editor");
    await editarNome("Do Edi");
    estado.recusa = recusa;
    await tocar("Salvar tática");
    expect(screen.getByText(titulo)).toBeOnTheScreen();
    expect(await guardado("prancheta:equipe:rascunho:")).toHaveLength(1);
    await tocar("Guardar só neste celular");
    expect(await lerJson("prancheta:tatica:a1")).toMatchObject({ nome: "Do Edi" });
    expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
    expect(endereco()).toBe("/");
    expect(screen.getByText("Do Edi")).toBeOnTheScreen();
  });

  it("outra pessoa mudou antes: diz quem, e só oferece a cópia", async () => {
    const { estado } = await comEquipe("editor");
    await editarNome("Do Edi");
    estado.recusa = "mudou_no_servidor";
    await tocar("Salvar tática");
    expect(screen.getByText("Dani mudou esta tática")).toBeOnTheScreen();
    expect(ha("Trocar pela minha")).toBe(false);
    estado.recusa = null;
    await tocar("Guardar a minha como cópia");
    expect(estado.gravadas).toMatchObject([
      { documento: { nome: "Do Edi (cópia)" }, revisao: null },
    ]);
  });

  it("foi ela mesma, em outro celular: pode trocar pela de agora", async () => {
    const { estado } = await comEquipe("dono");
    await editarNome("De agora");
    estado.recusa = "mudou_no_servidor";
    await tocar("Salvar tática");
    expect(screen.getByText("Você já tinha mudado esta tática")).toBeOnTheScreen();
    estado.recusa = null;
    await tocar("Trocar pela minha");
    expect(estado.gravadas).toMatchObject([{ documento: { id: "a1", nome: "De agora" } }]);
  });
});

it("recebida por link: quem edita escolhe onde, e na equipe vai só para ela", async () => {
  const { estado } = await comEquipe("editor");
  await abrir(escreverLink(montarTatica("x", "Do link")));
  await tocar("Guardar");
  expect(screen.getByText("Guardar onde?")).toBeOnTheScreen();
  await tocar(/^Leões/);
  expect(estado.gravadas).toMatchObject([{ documento: { nome: "Do link" }, revisao: null }]);
  expect(await guardado("prancheta:tatica:")).toEqual([]);
});

it("recebida por link: o atleta guarda no celular, sem pergunta", async () => {
  const { estado } = await comEquipe("atleta");
  await abrir(escreverLink(montarTatica("x", "Do link")));
  await tocar("Guardar");
  expect(await guardado("prancheta:tatica:")).toHaveLength(1);
  expect(estado.gravadas).toEqual([]);
});

it("levar: vem tudo marcado, leva, e o que é da pessoa continua no celular", async () => {
  const { estado } = await comEquipe("dono");
  await plantarLocal("m1", "Só minha");
  await abrir("/levar");
  expect(screen.getByText("Só minha")).toBeOnTheScreen();
  await tocar("Levar 1 tática");
  expect(screen.getByText("Pronto, a equipe já vê")).toBeOnTheScreen();
  expect(estado.gravadas).toMatchObject([{ documento: { id: "m1" }, revisao: null }]);
  expect(await guardado("prancheta:tatica:")).toEqual(["prancheta:tatica:m1"]);
});

it("levar: o nome comprido diz qual é e leva a encurtar, sem segurar os outros", async () => {
  const { estado } = await comEquipe("dono");
  const comprido = "Saída de pressão ".repeat(6).trim();
  await plantarLocal("m1", comprido);
  await plantarLocal("m2", "Curta");
  await abrir("/levar");
  await tocar("Levar 2 táticas");
  expect(estado.gravadas).toMatchObject([{ documento: { id: "m2" } }]);
  expect(
    screen.getByText(
      "Curta já está na equipe. O nome de “Saída de pressão Saída de pressão…” passa de 80 letras. Encurte e tente de novo.",
    ),
  ).toBeOnTheScreen();
  // Tentar de novo sem encurtar daria no mesmo.
  expect(ha(/^Enviar/)).toBe(false);
  await tocar("Encurtar o nome");
  expect(endereco()).toBe("/tatica/m1/detalhes");
  expect(screen.getByLabelText("Nome").props.value).toBe(comprido);
});

describe("um aviso de cada vez", () => {
  const CONVITE = "Deixe na tela inicial";
  it("sem internet ou com mudança por enviar, o convite de instalar espera", async () => {
    jest.mocked(cabeConvidarParaInstalar).mockResolvedValue(true);
    const { estado } = await comEquipe("editor");
    await abrir("/");
    expect(screen.getByText(CONVITE)).toBeOnTheScreen();
    await screen.unmount();
    contarGravacao();
    estado.falha = "sem_internet";
    await abrir("/");
    expect(screen.queryByText(CONVITE)).toBeNull();
    await screen.unmount();
    estado.falha = null;
    contarGravacao();
    await guardarRascunho(
      { equipeId: EQUIPE, pessoaId: "Edi" },
      { tipo: "tatica", registro: montarTatica("a1", "Do Edi"), revisao: null, pronto: true },
    );
    await abrir("/");
    expect(screen.getByText("Você criou Do Edi")).toBeOnTheScreen();
    expect(screen.queryByText(CONVITE)).toBeNull();
  });
});

it("tirada da equipe: a lista diz, e depois mostra só o que é dela", async () => {
  const { estado } = await comEquipe("editor");
  await abrir("/");
  await screen.unmount();
  contarGravacao();
  estado.equipes = [];
  await abrir("/");
  expect(screen.getByText("Você não está mais em Leões")).toBeOnTheScreen();
  await tocar("Ver minhas táticas");
  expect(screen.getByText(EXEMPLO)).toBeOnTheScreen();
  expect(ha(/Trocar$/)).toBe(false);
});

it("tirada da equipe com o celular cheio: diz que falta espaço, e tentar de novo guarda", async () => {
  const { estado } = await comEquipe("editor");
  await guardarRascunho(
    { equipeId: EQUIPE, pessoaId: "Edi" },
    { tipo: "tatica", registro: montarTatica("a1", "Do Edi"), revisao: null, pronto: true },
  );
  estado.equipes = [];
  const guardar = jest.mocked(AsyncStorage.setItem);
  const deVerdade = guardar.getMockImplementation()!;
  guardar.mockImplementation(async (chave, valor) => {
    if (chave.startsWith("prancheta:tatica:")) throw new Error("cheio");
    return deVerdade(chave, valor);
  });
  await abrir("/");
  expect(screen.getByText("Falta espaço neste celular")).toBeOnTheScreen();
  expect(
    screen.getByText(
      "Você não está mais em Leões, e a sua mudança em Do Edi ainda não coube em Só neste celular. Libere espaço e tente de novo.",
    ),
  ).toBeOnTheScreen();
  await tocar("Tentar de novo");
  expect(await guardado("prancheta:equipe:rascunho:")).toHaveLength(1);
  guardar.mockImplementation(deVerdade);
  await tocar("Tentar de novo");
  expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
  expect(await lerJson("prancheta:tatica:a1")).toMatchObject({ nome: "Do Edi" });
});

describe("a sessão deixou de valer com mudança por enviar", () => {
  async function cair() {
    const { estado } = await comEquipe("editor");
    await abrir("/tatica/a1/detalhes");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Do Edi");
    estado.falha = "sem_internet";
    await tocar("Salvar tática");
    await tocar("Deixar para depois");
    await screen.unmount();
    contarGravacao();
    estado.falha = "entre_de_novo";
    await abrir("/");
  }

  it("diz o que a equipe não viu, e oferece entrar para enviar", async () => {
    await cair();
    expect(screen.getByText("Entre de novo")).toBeOnTheScreen();
    expect(
      screen.getByText(/A equipe ainda não viu: Do Edi\. Entre para enviar\./),
    ).toBeOnTheScreen();
    expect(await guardado("prancheta:equipe:rascunho:")).toHaveLength(1);
    await tocar("Entrar");
    expect(endereco()).toBe("/equipe");
  });

  it("ou vê o que é só dela, sem mexer no que espera, e o aviso volta quando o app abre", async () => {
    await cair();
    await tocar("Ver minhas táticas");
    expect(screen.getByText(EXEMPLO)).toBeOnTheScreen();
    expect(await guardado("prancheta:equipe:rascunho:")).toHaveLength(1);
    expect(await guardado("prancheta:tatica:")).toEqual([]);
    expect(await guardado("prancheta:equipe:quem-caiu")).toHaveLength(1);
    expect(await guardado("prancheta:equipe:saida")).toHaveLength(1);
  });

  it("ou fica com ela só no celular; sem espaço, avisa e nada se perde", async () => {
    await cair();
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error("cheio"));
    await tocar("Guardar só neste celular");
    expect(screen.getByText(/O aparelho não guardou/)).toBeOnTheScreen();
    expect(await guardado("prancheta:equipe:rascunho:")).toHaveLength(1);
    await tocar("Guardar só neste celular");
    expect(screen.getByText("Do Edi")).toBeOnTheScreen();
    expect(await guardado("prancheta:equipe:rascunho:")).toEqual([]);
  });
});
