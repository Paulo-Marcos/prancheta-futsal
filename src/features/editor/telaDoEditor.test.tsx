import { act, fireEvent, screen } from "@testing-library/react-native";
import { Platform, StyleSheet, View, processColor } from "react-native";
import { coresDaQuadra } from "@/compartilhado/quadra/cores";
import { alternarMarcadores } from "@/dominio/jogada/formacoes";
import { trocarDesenho } from "@/dominio/tatica/criar";
import { taticasNoAparelho } from "@/infraestrutura/aparelho/taticas";
import {
  aoConcluir,
  aoDesenhar,
  aoSalvar,
  abrirEditor,
  apertar,
  arrastar,
  botao,
  camada,
  campo,
  chave,
  concluir,
  conferirLugar,
  darABola,
  encostar,
  espaco,
  escrever,
  gravado,
  interromper,
  levantar,
  levar,
  soltar,
  passarOEco,
  TATICA,
  teclar,
  tentarSair,
  tocar,
  tocarDeRelance,
  tocarForaDaGaveta,
  tocarNaPeca,
} from "./editorDeTeste";
import { saida } from "./rotasDeTeste";

const semEspaco = Object.assign(new Error(), { name: "QuotaExceededError" });

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./rotasDeTeste")>("./rotasDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const comMarcadores = trocarDesenho(
  TATICA,
  "variante-1",
  alternarMarcadores(TATICA.variantes[0].desenho),
);
const X1 = comMarcadores.variantes[0].desenho.inicio.pecas.X1!;
const soInicio = trocarDesenho(comMarcadores, "variante-1", {
  ...comMarcadores.variantes[0].desenho,
  passos: [],
});
async function bloquearComD() {
  await tocarNaPeca([16, 14]);
  await apertar(chave("Bloquear"));
}
const aneis = (peca: string) =>
  camada(peca).queryAll((no) => no.props.r === "1.42" || no.props.r === 1.42).length;

afterEach(() => jest.restoreAllMocks());
beforeEach(() => {
  jest.clearAllMocks();
  aoSalvar.mockResolvedValue(true);
});

describe("arrastar", () => {
  beforeEach(() => abrirEditor());

  it("leva a peça com o dedo sem redesenhar a tela, e grava ao soltar", async () => {
    await tocar("Passo 1");
    await encostar([16, 14]);
    aoDesenhar.mockClear();
    await levar([16, 14], [15, 10]);
    conferirLugar("D", [15, 10]);
    await levar([16, 14], [14, 8]);
    conferirLugar("D", [14, 8]);
    conferirLugar("E", [4, 10]);
    expect(aoDesenhar).not.toHaveBeenCalled();
    await soltar([16, 14], [14, 8]);
    conferirLugar("D", [14, 8]);
    expect((await gravado()).passos[0]!.movimentos.D).toEqual({ ate: [14, 8] });
  });

  it("ao soltar, não pisca no lugar de onde saiu", async () => {
    await tocar("Passo 1");
    await encostar([16, 14]);
    await levar([16, 14], [14, 8]);
    await levantar([16, 14], [14, 8]);
    conferirLugar("D", [14, 8]);
  });

  it("leva a bola junto com quem está com ela", async () => {
    await tocar("Passo 1");
    await encostar([4, 10]);
    await levar([4, 10], [8, 6]);
    conferirLugar("bola", [8.8, 5.3]);
  });

  it("não deixa a peça sair da quadra", async () => {
    await tocar("Passo 1");
    await encostar([16, 14]);
    await levar([16, 14], [40, -20]);
    conferirLugar("D", [20, 0]);
    await soltar([16, 14], [40, -20]);
    conferirLugar("D", [20, 0]);
    expect((await gravado()).passos[0]!.movimentos.D).toEqual({ ate: [20, 0] });
  });

  it("na posição inicial muda de onde se sai, sem criar movimento", async () => {
    await arrastar([16, 14], [12, 12]);
    conferirLugar("D", [12, 12]);
    const { inicio, passos } = await gravado();
    expect(inicio.pecas.D).toEqual([12, 12]);
    expect(passos).toEqual(TATICA.variantes[0].desenho.passos);
  });

  it("devolve a peça quando o sistema toma o toque", async () => {
    await encostar([16, 14]);
    await levar([16, 14], [12, 12]);
    await interromper([16, 14]);
    conferirLugar("D", [16, 14]);
  });

  it("ignora um segundo dedo", async () => {
    await encostar([16, 14]);
    await levar([16, 14], [12, 12]);
    await levar([16, 14], [2, 2], "1");
    conferirLugar("D", [12, 12]);
  });

  it("mover num passo antigo não muda aonde os seguintes chegam", async () => {
    await tocar("Passo 2");
    await arrastar([4, 10], [6, 5]);
    await tocar("Passo 1");
    await arrastar([4, 10], [2, 12]);
    await tocar("Passo 2");
    conferirLugar("E", [6, 5]);
    const chegadas = (await gravado()).passos.map(({ movimentos }) => movimentos.E?.ate);
    expect(chegadas).toEqual([
      [2, 12],
      [6, 5],
    ]);
  });
});

describe("escolher a peça", () => {
  beforeEach(() => abrirEditor(comMarcadores));

  it("o toque marca com anel branco, nunca amarelo, sem mover nada", async () => {
    await tocar("Passo 1");
    expect(aneis("D")).toBe(0);
    await tocarNaPeca([16, 14]);
    expect(aneis("D")).toBe(1);
    expect(aneis("P")).toBe(0);
    conferirLugar("D", [16, 14]);
    // O SVG guarda a cor já convertida em número.
    const tela = JSON.stringify(screen.toJSON());
    expect(tela).toContain(String(processColor(coresDaQuadra.linha)));
    expect(tela).not.toContain(String(processColor(coresDaQuadra.voce)));
    await tocarNaPeca([1, 1]);
    expect(aneis("D")).toBe(0);
  });

  it("sem peça escolhida, as ferramentas ficam desligadas e dizem o que fazer", async () => {
    await tocar("Passo 1");
    const ferramentas = () => [botao("Dar a bola"), chave("Curvar"), chave("Bloquear")];
    for (const ferramenta of ferramentas()) expect(ferramenta).toBeDisabled();
    expect(screen.getByText("Arraste uma peça ou toque nela para escolher.")).toBeOnTheScreen();
    await tocarNaPeca([16, 14]);
    for (const ferramenta of ferramentas()) expect(ferramenta).toBeEnabled();
    expect(screen.queryByText(/^Arraste uma peça/)).not.toBeOnTheScreen();
  });

  it("no início, o toque dá a bola ao atleta, mas não ao marcador", async () => {
    await tocarNaPeca([16, 14]);
    conferirLugar("bola", [16.8, 13.3]);
    await tocarNaPeca(X1);
    expect((await gravado()).inicio.bola).toBe("D");
  });
});

describe("dar a bola", () => {
  beforeEach(async () => {
    await abrirEditor();
    await tocar("Passo 1");
    await tocarNaPeca([4, 10]);
  });

  it("pergunta quem recebe e marca quem pode", async () => {
    await tocar("Dar a bola");
    expect(screen.getByText("Quem recebe?")).toBeOnTheScreen();
    expect(["F", "D", "P", "E"].map(aneis)).toEqual([1, 1, 1, 0]);
    await tocar("Cancelar");
    expect(screen.queryByText("Quem recebe?")).not.toBeOnTheScreen();
    conferirLugar("bola", [4.8, 9.3]);
  });

  it("entrega ao atleta tocado", async () => {
    await darABola([16.3, 13.8]);
    conferirLugar("bola", [16.8, 13.3]);
    expect((await gravado()).passos[0]!.bola).toBe("D");
  });

  it("lança num ponto vazio da quadra", async () => {
    await darABola([7, 3]);
    conferirLugar("bola", [7, 3]);
    expect((await gravado()).passos[0]!.bola).toEqual([7, 3]);
  });
});

describe("curvar e bloquear", () => {
  it("a alça arrastada curva a corrida", async () => {
    await abrirEditor();
    await tocar("Passo 1");
    await tocarNaPeca([4, 10]);
    await apertar(chave("Curvar"));
    expect(chave("Curvar")).toBeChecked();
    const alca = [5.35, 12] as const;
    conferirLugar("alca", alca);
    await encostar(alca);
    await levar(alca, [9, 12]);
    conferirLugar("alca", [9, 12]);
    await soltar(alca, [9, 12]);
    conferirLugar("alca", [9, 12]);
    expect((await gravado()).passos[0]!.movimentos.E).toEqual({ ate: [4, 10], via: [9, 12] });
  });

  it("arrastar outra peça encerra a curva", async () => {
    await abrirEditor();
    await tocar("Passo 1");
    await arrastar([16, 14], [14, 8]);
    await tocarNaPeca([4, 10]);
    await apertar(chave("Curvar"));
    await arrastar([14, 8], [13, 9]);
    expect(chave("Curvar")).not.toBeChecked();
    expect(screen.queryByTestId("peca-alca", { includeHiddenElements: true })).toBeNull();
  });

  it("explica que só se curva quem corre", async () => {
    await abrirEditor();
    await tocar("Passo 1");
    await tocarNaPeca([16, 14]);
    await apertar(chave("Curvar"));
    expect(screen.getByText("Arraste a peça antes de curvar a corrida.")).toBeOnTheScreen();
    expect(chave("Curvar")).not.toBeChecked();
  });

  it("liga e desliga o bloqueio de um atleta", async () => {
    await abrirEditor(comMarcadores);
    await tocar("Passo 1");
    await tocarNaPeca([16, 14]);
    await apertar(chave("Bloquear"));
    expect(chave("Bloquear")).toBeChecked();
    expect((await gravado()).passos[0]!.bloqueio).toBe("D");
    await apertar(chave("Bloquear"));
    expect(chave("Bloquear")).not.toBeChecked();
  });

  it("guarda o passo que só tem bloqueio quando a pessoa sai dele", async () => {
    await abrirEditor(comMarcadores);
    await tocar("Passo 2");
    await tocar("Próximo passo");
    await bloquearComD();
    await tocar("Passo 1");
    expect(botao("Passo 3")).toBeOnTheScreen();
    expect(screen.queryByText("O passo 3 estava vazio e não foi gravado.")).toBeNull();
    await tocar("Passo 3");
    expect(chave("Bloquear")).toBeOnTheScreen();
  });

  it("não bloqueia com marcador, nem sem ninguém para bloquear", async () => {
    await abrirEditor(comMarcadores);
    await tocar("Passo 1");
    await tocarNaPeca(X1);
    await apertar(chave("Bloquear"));
    expect(screen.getByText("Só atletas da equipe bloqueiam.")).toBeOnTheScreen();
    await tocar("Posição inicial");
    await apertar(chave("Marcadores"));
    await tocar("Passo 1");
    await tocarNaPeca([16, 14]);
    await apertar(chave("Bloquear"));
    expect(screen.getByText(/^Ligue os marcadores no Início/)).toBeOnTheScreen();
    expect(chave("Bloquear")).not.toBeChecked();
  });
});

describe("passos", () => {
  beforeEach(() => abrirEditor());

  it("Próximo passo avança e, no último, abre outro", async () => {
    await tocar("Próximo passo");
    expect(botao("Passo 1, aberto")).toBeOnTheScreen();
    expect(campo("O que acontece neste passo")).toHaveDisplayValue("E conduz.");
    await tocar("Próximo passo");
    await tocar("Próximo passo");
    expect(botao("Passo 3, aberto")).toBeOnTheScreen();
    conferirLugar("E", [4, 10]);
  });

  it("não deixa um passo vazio virar passo", async () => {
    await tocar("Passo 2");
    await tocar("Próximo passo");
    await tocar("Próximo passo");
    expect(screen.getByText("Passo vazio. Mova uma peça ou passe a bola.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Passo 4/ })).toBeNull();
    await tocar("Passo 1");
    expect(screen.getByText("O passo 3 estava vazio e não foi gravado.")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Passo 3/ })).toBeNull();
  });

  it("conclui sem o passo vazio que ficou aberto no fim", async () => {
    await arrastar([16, 14], [12, 12]);
    await tocar("Passo 2");
    await tocar("Próximo passo");
    expect((await gravado()).passos).toHaveLength(2);
  });

  it("para e explica quando concluir jogaria fora um texto", async () => {
    await tocar("Passo 2");
    await tocar("Próximo passo");
    await escrever("O que acontece neste passo", "Finaliza.");
    await tocar("Passo 1");
    await arrastar([16, 14], [12, 12]);
    await tocar("Concluir");
    expect(aoSalvar).not.toHaveBeenCalled();
    expect(botao("Passo 3, aberto")).toBeOnTheScreen();
    expect(screen.getByText("O passo 3 só tem texto. Mova uma peça.")).toBeOnTheScreen();
  });

  it("apaga o passo aberto", async () => {
    await tocar("Passo 1");
    await tocar("Mais opções do passo");
    await tocar("Apagar este passo");
    expect((await gravado()).passos.map(({ texto }) => texto)).toEqual(["E passa."]);
  });
});

it("Desfazer volta cada mudança, na ordem, no passo em que ela aconteceu", async () => {
  await abrirEditor(comMarcadores);
  expect(botao("Desfazer")).toBeDisabled();
  await apertar(chave("Nosso goleiro"));
  await tocar("Passo 1");
  await arrastar([16, 14], [12, 13]);
  await darABola([10, 5]);
  await escrever("O que acontece neste passo", "D");
  await escrever("O que acontece neste passo", "D corre");
  await tocar("Passo 2");

  await tocar("Desfazer");
  expect(botao("Passo 1, aberto")).toBeOnTheScreen();
  expect(campo("O que acontece neste passo")).toHaveDisplayValue("E conduz.");
  conferirLugar("bola", [10.8, 4.3]);
  await tocar("Desfazer");
  conferirLugar("bola", [4.8, 9.3]);
  conferirLugar("D", [12, 13]);
  await tocar("Desfazer");
  conferirLugar("D", [16, 14]);
  await tocar("Desfazer");
  expect(chave("Nosso goleiro")).not.toBeChecked();
  expect(botao("Desfazer")).toBeDisabled();
});

it("marcadores e nosso goleiro saem da quadra e dos passos, sem deixar resto", async () => {
  await abrirEditor(comMarcadores);
  await apertar(chave("Nosso goleiro"));
  const { G } = (await gravado()).inicio.pecas;
  await tocar("Passo 1");
  await arrastar(X1, [18, 9]);
  await arrastar(G!, [18, 19]);
  const antes = await gravado();
  expect(Object.keys(antes.passos[0]!.movimentos).sort()).toEqual(["E", "G", "X1"]);
  await tocar("Posição inicial");
  await apertar(chave("Marcadores"));
  await apertar(chave("Nosso goleiro"));
  expect(screen.queryByTestId("peca-X1", { includeHiddenElements: true })).toBeNull();
  await escreverNoPasso1();
  expect(JSON.stringify(await gravado())).not.toMatch(/"X\d"|"GA?"/);
});

/** Deixa uma mudança para salvar: sem os extras, a tática volta a ser a de antes. */
async function escreverNoPasso1() {
  await tocar("Passo 1");
  await escrever("O que acontece neste passo", "E avança.");
}

it("a variante nasce do passo aberto, e o topo troca entre elas", async () => {
  await abrirEditor();
  expect(screen.queryByRole("button", { name: /Trocar$/ })).toBeNull();
  await tocar("Passo 1");
  await tocar("Mais opções do passo");
  await tocar(/^Criar variante daqui/);
  expect(screen.getByText("Começa igual até o passo 1.")).toBeOnTheScreen();
  await tocar("Criar variante");
  expect(screen.getByText("Dê um nome à variante.")).toBeOnTheScreen();
  await escrever(/^Nome/, " Principal ");
  await escrever(/^Quando usar/, "Quando a ala fecha.");
  expect(screen.getByText("Já existe uma variante com esse nome.")).toBeOnTheScreen();
  await escrever(/^Nome/, "Fundo");
  await tocar("Criar variante");

  expect(botao("Roda, variante Fundo. Trocar")).toBeOnTheScreen();
  expect(botao("Passo 1, aberto")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /^Passo 2/ })).toBeNull();
  await arrastar([4, 10], [8, 8]);
  await tocar(/Trocar$/);
  expect(botao("Fundo, aberta. Quando a ala fecha.")).toBeOnTheScreen();
  await tocar("Principal");
  await tocar("Passo 1");
  conferirLugar("E", [4, 10]);

  const [principal, fundo] = (await concluir()).variantes;
  expect(principal).toEqual(TATICA.variantes[0]);
  expect(fundo).toMatchObject({ nome: "Fundo", quandoUsar: "Quando a ala fecha." });
  expect(fundo!.desenho.passos.map(({ movimentos }) => movimentos.E!.ate)).toEqual([[8, 8]]);
});

it("a variante não nasce com nome que não se vê, nem com a marca que veio colada", async () => {
  await abrirEditor();
  await tocar("Mais opções do passo");
  await tocar(/^Criar variante daqui/);
  await escrever(/^Nome/, "\u200b");
  await escrever(/^Quando usar/, "\u200e");
  await tocar("Criar variante");
  expect(screen.getByText("Dê um nome à variante.")).toBeOnTheScreen();
  expect(screen.getByText(/^Diga em que situação/)).toBeOnTheScreen();
  await escrever(/^Nome/, "\u200e Principal");
  expect(screen.getByText("Já existe uma variante com esse nome.")).toBeOnTheScreen();
  await escrever(/^Nome/, "\u200e Fundo");
  await escrever(/^Quando usar/, "Quando a ala fecha.\u202c");
  await tocar("Criar variante");
  const [, fundo] = (await concluir()).variantes;
  expect(fundo).toMatchObject({ nome: "Fundo", quandoUsar: "Quando a ala fecha." });
});

it("o nome repetido conta mesmo se o da variante antiga tem o que não se vê", async () => {
  const [principal, ...outras] = TATICA.variantes;
  await abrirEditor({
    ...TATICA,
    variantes: [{ ...principal, nome: "\u200e Principal\u200f" }, ...outras],
  });
  await tocar("Mais opções do passo");
  await tocar(/^Criar variante daqui/);
  await escrever(/^Nome/, "Principal");
  await tocar("Criar variante");
  expect(screen.getByText("Já existe uma variante com esse nome.")).toBeOnTheScreen();
});

describe("com um passo antigo esvaziado", () => {
  beforeEach(async () => {
    await abrirEditor();
    await tocar("Passo 2");
    await tocar("Próximo passo");
    await arrastar([10, 17], [12, 15]);
    await tocar("Passo 1");
    await arrastar([4, 10], [4, 14]);
    await escrever("O que acontece neste passo", "");
  });

  it("ir a um passo seguinte abre o que a pessoa tocou, com o número novo", async () => {
    await tocar("Passo 2");
    expect(botao("Passo 1, aberto")).toBeOnTheScreen();
    expect(campo("O que acontece neste passo")).toHaveDisplayValue("E passa.");
    expect(botao("Passo 2")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Passo 3" })).toBeNull();
  });

  it("a variante copia só até onde a folha promete", async () => {
    await tocar("Mais opções do passo");
    await tocar(/^Criar variante daqui/);
    expect(screen.getByText("Começa da mesma posição inicial.")).toBeOnTheScreen();
    await escrever(/^Nome/, "Fundo");
    await escrever(/^Quando usar/, "Quando a ala fecha.");
    await tocar("Criar variante");
    expect(botao("Posição inicial, aberto")).toBeOnTheScreen();
    await tocar(/Trocar$/);
    await tocar(/^Principal/);
    expect(botao("Passo 2")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Passo 3" })).toBeNull();
    const [principal, fundo] = (await concluir()).variantes;
    expect(principal.desenho.passos.map(({ texto }) => texto)).toEqual(["E passa.", ""]);
    expect(fundo!.desenho.passos).toEqual([]);
  });
});

describe("sair", () => {
  it("sem mudança não segura ninguém, e Concluir só fecha", async () => {
    await abrirEditor();
    await tocar("Passo 2");
    await tocar("Próximo passo");
    expect(saida.segura).toBe(false);
    await tocar("Concluir");
    expect(aoSalvar).not.toHaveBeenCalled();
    expect(aoConcluir).toHaveBeenCalledTimes(1);
  });

  it("com mudança, pergunta e diz o que se perde", async () => {
    await abrirEditor();
    await tocar("Passo 1");
    await arrastar([16, 14], [12, 12]);
    expect(saida.segura).toBe(true);
    await tentarSair();
    expect(screen.getByText("Sair sem salvar?")).toBeOnTheScreen();
    expect(screen.getByText("Você mudou 1 passo de Roda.")).toBeOnTheScreen();
    await tocar("Continuar editando");
    expect(screen.queryByText("Sair sem salvar?")).toBeNull();
    expect(saida.repetir).not.toHaveBeenCalled();
    conferirLugar("D", [12, 12]);
  });

  it("Salvar e sair guarda e segue para onde a pessoa ia", async () => {
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    await tentarSair();
    await tocar("Salvar e sair");
    expect(aoSalvar.mock.lastCall![0].variantes[0].desenho.inicio.pecas.D).toEqual([12, 12]);
    expect(saida.repetir).toHaveBeenCalledTimes(1);
    expect(saida.segura).toBe(false);
  });

  it("Descartar segue sem guardar", async () => {
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    await tentarSair();
    await tocar("Descartar mudanças");
    expect(aoSalvar).not.toHaveBeenCalled();
    expect(saida.repetir).toHaveBeenCalledTimes(1);
  });

  it("desfazer tudo libera a saída", async () => {
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    await tocar("Desfazer");
    expect(saida.segura).toBe(false);
  });

  it("tática nova sempre avisa, e Concluir guarda antes de fechar", async () => {
    await abrirEditor(TATICA, true);
    await tentarSair();
    expect(screen.getByText("Roda ainda não foi salva.")).toBeOnTheScreen();
    await tocar("Continuar editando");
    await tocar("Concluir");
    expect(aoSalvar).toHaveBeenCalledTimes(1);
    expect(saida.soltar).toHaveBeenCalled();
    expect(aoConcluir).toHaveBeenCalledTimes(1);
  });

  it.each(["Concluir", "Salvar e sair"])(
    "%s não finge que salvou quando o aparelho recusa",
    async (nome) => {
      aoSalvar.mockResolvedValue(false);
      await abrirEditor();
      await arrastar([16, 14], [12, 12]);
      if (nome === "Salvar e sair") await tentarSair();
      await tocar(nome);
      expect(screen.getByText("Não foi possível salvar")).toBeOnTheScreen();
      expect(aoConcluir).not.toHaveBeenCalled();
      expect(saida.repetir).not.toHaveBeenCalled();
      passarOEco();
      await tocar("Continuar editando");
      expect(screen.queryByText("Não foi possível salvar")).toBeNull();
      expect(screen.queryByText("Sair sem salvar?")).toBeNull();
      expect(saida.segura).toBe(true);
      conferirLugar("D", [12, 12]);
    },
  );

  it.each([
    ["Concluir", aoConcluir],
    ["Salvar e sair", saida.repetir],
  ])("depois da falha em %s, Tentar de novo guarda e segue", async (nome, seguir) => {
    aoSalvar.mockResolvedValue(false);
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    if (nome === "Salvar e sair") await tentarSair();
    await tocar(nome);
    passarOEco();
    await tocar("Tentar de novo");
    expect(screen.getByText("Não foi possível salvar")).toBeOnTheScreen();
    expect(seguir).not.toHaveBeenCalled();
    aoSalvar.mockResolvedValue(true);
    passarOEco();
    await tocar("Tentar de novo");
    expect(screen.queryByText("Não foi possível salvar")).toBeNull();
    expect(aoSalvar).toHaveBeenCalledTimes(3);
    expect(seguir).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["por falta de espaço", semEspaco, /Libere espaço/],
    ["por outro motivo", new Error("bloqueado"), /^Tente de novo\. Se sair agora/],
  ])("%s, o aviso diz só o que se sabe", async (_, erro, recado) => {
    aoSalvar.mockRejectedValueOnce(erro);
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    await tocar("Concluir");
    expect(screen.getByText("Não foi possível salvar")).toBeOnTheScreen();
    expect(screen.getByText(recado)).toBeOnTheScreen();
    aoSalvar.mockResolvedValue(true);
    passarOEco();
    await tocar("Tentar de novo");
    expect(aoConcluir).toHaveBeenCalledTimes(1);
  });

  it("recusa sem motivo conhecido não manda liberar espaço", async () => {
    aoSalvar.mockResolvedValue(false);
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    await tocar("Concluir");
    expect(screen.queryByText(/espaço/)).toBeNull();
  });

  it("tática antiga com marca invisível no tipo: Concluir salva limpa e fecha", async () => {
    aoSalvar.mockImplementation(taticasNoAparelho.guardar);
    const [principal] = TATICA.variantes;
    const soMarca = { texto: "\u200e", movimentos: {}, bola: "P" as const };
    const passos = [...principal.desenho.passos, soMarca];
    await abrirEditor({
      ...TATICA,
      tipo: "\u200e Saída nossa",
      variantes: [{ ...principal, desenho: { ...principal.desenho, passos } }],
    });
    await arrastar([16, 14], [12, 12]);
    await tocar("Concluir");
    expect(screen.queryByText("Não foi possível salvar")).toBeNull();
    expect(aoConcluir).toHaveBeenCalledTimes(1);
    const { taticas } = await taticasNoAparelho.ler();
    expect(taticas[0]).toMatchObject({ id: "roda", tipo: "Saída nossa" });
    expect(taticas[0]!.variantes[0].desenho.passos).toHaveLength(2);
  });

  it("o segundo toque de um toque duplo não esconde a falha", async () => {
    aoSalvar.mockResolvedValue(false);
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    await tocar("Concluir");
    await tocarForaDaGaveta();
    await tocarDeRelance(botao("Continuar editando"));
    expect(screen.getByText("Não foi possível salvar")).toBeOnTheScreen();
    passarOEco();
    await tocarForaDaGaveta();
    expect(screen.queryByText("Não foi possível salvar")).toBeNull();
  });

  it("o que muda enquanto grava também é guardado antes de fechar", async () => {
    let responder: (guardou: boolean) => void = () => {};
    aoSalvar.mockImplementationOnce(() => new Promise((resolve) => (responder = resolve)));
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    await tocar("Concluir");
    await arrastar([10, 5], [8, 4]);
    await act(async () => responder(true));
    expect(aoSalvar).toHaveBeenCalledTimes(2);
    expect(aoSalvar.mock.lastCall![0].variantes[0].desenho.inicio.pecas).toMatchObject({
      D: [12, 12],
      P: [8, 4],
    });
    expect(aoConcluir).toHaveBeenCalledTimes(1);
  });

  it("dois toques em Concluir salvam uma vez só", async () => {
    let responder: (guardou: boolean) => void = () => {};
    aoSalvar.mockReturnValue(new Promise((resolve) => (responder = resolve)));
    await abrirEditor();
    await arrastar([16, 14], [12, 12]);
    await tocar("Concluir");
    await tocar("Concluir");
    await act(async () => responder(true));
    expect(aoSalvar).toHaveBeenCalledTimes(1);
    expect(aoConcluir).toHaveBeenCalledTimes(1);
  });
});

describe.each([
  ["texto", () => escrever("O que acontece neste passo", "Finaliza.")],
  ["bloqueio", bloquearComD],
])("passo novo só com %s, sem nenhuma outra mudança", (so, fazer) => {
  const recado = `O passo 1 só tem ${so}. Mova uma peça.`;
  beforeEach(async () => {
    await abrirEditor(soInicio);
    await tocar("Gravar o primeiro passo");
    expect(saida.segura).toBe(false);
    await fazer();
  });

  it("Concluir para e explica, em vez de fechar como se tivesse salvo", async () => {
    await tocar("Concluir");
    expect(screen.getByText(recado)).toBeOnTheScreen();
    expect(botao("Passo 1, aberto")).toBeOnTheScreen();
    expect(aoSalvar).not.toHaveBeenCalled();
    expect(aoConcluir).not.toHaveBeenCalled();
  });

  // Seta, voltar do navegador e recarregar passam todos por esta guarda.
  it("segura a saída, diz o que se perde e não sai sem salvar", async () => {
    expect(saida.segura).toBe(true);
    await tentarSair();
    expect(screen.getByText("Você mudou 1 passo de Roda.")).toBeOnTheScreen();
    await tocar("Salvar e sair");
    expect(screen.queryByText("Sair sem salvar?")).toBeNull();
    expect(screen.getByText(recado)).toBeOnTheScreen();
    expect(aoSalvar).not.toHaveBeenCalled();
    expect(saida.repetir).not.toHaveBeenCalled();
    expect(saida.segura).toBe(true);
  });
});

describe("cada gesto é um Desfazer", () => {
  const passo = "O que acontece neste passo";
  beforeEach(async () => {
    await abrirEditor();
    await tocar("Passo 1");
  });

  it("escrever depois de desfazer, ou depois de ir a outro passo", async () => {
    await escrever(passo, "Um");
    await escrever(passo, "Um dois");
    await tocar("Passo 2");
    await tocar("Passo 1");
    await escrever(passo, "Três");
    await tocar("Desfazer");
    expect(campo(passo)).toHaveDisplayValue("Um dois");
    await escrever(passo, "Quatro");
    await tocar("Desfazer");
    expect(campo(passo)).toHaveDisplayValue("Um dois");
    await tocar("Desfazer");
    expect(campo(passo)).toHaveDisplayValue("E conduz.");
  });

  it("andar com as setas antes e depois de escolher a peça", async () => {
    await teclar(botao(/^Ala direita/), "ArrowUp", "ArrowUp");
    await teclar(botao(/^Ala direita/), "Enter", "ArrowUp");
    conferirLugar("D", [16, 12.5]);
    await tocar("Desfazer");
    conferirLugar("D", [16, 13]);
    await tocar("Desfazer");
    conferirLugar("D", [16, 14]);
  });
});

describe("teclado", () => {
  beforeEach(() => abrirEditor());

  it("as setas movem a peça em foco meio metro, e um Desfazer volta a caminhada", async () => {
    await tocar("Passo 1");
    await teclar(botao(/^Ala direita/), "Enter");
    expect(aneis("D")).toBe(1);
    await teclar(botao(/^Ala direita/), "ArrowUp", "ArrowUp", "ArrowLeft");
    conferirLugar("D", [15.5, 13]);
    await tocar("Desfazer");
    conferirLugar("D", [16, 14]);
  });

  it("no início, Enter dá a bola", async () => {
    await teclar(botao(/^Pivô/), "Enter");
    conferirLugar("bola", [10.8, 4.3]);
  });

  it("dá a bola a um atleta ou a um ponto, e Esc cancela", async () => {
    await tocar("Passo 1");
    await teclar(botao(/^Ala esquerda/), "Enter");
    await tocar("Dar a bola");
    await teclar(botao(/^Fixo/), "Enter");
    conferirLugar("bola", [10.8, 16.3]);
    await tocar("Dar a bola");
    expect(["F", "D", "P", "E"].map(aneis)).toEqual([0, 0, 0, 0]);
    expect(screen.getByText("Mova a mira com as setas e confirme com Enter.")).toBeOnTheScreen();
    await teclar(screen.getByRole("slider"), ...Array(5).fill("ArrowUp"), "Enter");
    conferirLugar("bola", [10.8, 13.8]);
    await tocar("Dar a bola");
    await teclar(screen.getByText("Quem recebe?"), "Escape");
    expect(screen.queryByText("Quem recebe?")).toBeNull();
  });

  it("Espaço liga e desliga as chaves no navegador, uma vez só e sem rolar a página", async () => {
    jest.replaceProperty(Platform, "OS", "web");
    const naoRolar = await espaco(chave("Marcadores"));
    expect(chave("Marcadores")).toBeChecked();
    expect(naoRolar).toHaveBeenCalled();
    await espaco(chave("Nosso goleiro"));
    expect(chave("Nosso goleiro")).toBeChecked();
    await tocar("Passo 1");
    await teclar(botao(/^Ala esquerda/), "Enter");
    for (const nome of ["Curvar", "Bloquear"]) {
      await espaco(chave(nome));
      expect(chave(nome)).toBeChecked();
      await espaco(chave(nome), true);
      expect(chave(nome)).toBeChecked();
      await espaco(chave(nome));
      expect(chave(nome)).not.toBeChecked();
    }
  });

  it("Espaço fica com o sistema fora do navegador, que já toca a chave por ele", async () => {
    const naoRolar = await espaco(chave("Marcadores"));
    expect(chave("Marcadores")).not.toBeChecked();
    expect(naoRolar).not.toHaveBeenCalled();
  });

  it("Esc na curva devolve o foco a Curvar, e com uma folha aberta só fecha a folha", async () => {
    await tocar("Passo 1");
    await teclar(botao(/^Ala esquerda/), "Enter");
    await apertar(chave("Curvar"));
    const focos = jest.mocked(View.prototype.focus);
    focos.mockClear();
    await tocar("Mais opções do passo");
    await teclar(botao("Fechar"), "Escape");
    expect(focos).not.toHaveBeenCalled();
    await tocar("Fechar");
    await teclar(screen.getByText("O que acontece neste passo"), "Escape");
    expect(focos).toHaveBeenCalledTimes(1);
    expect(chave("Curvar")).not.toBeChecked();
  });

  it("curva pelas setas e devolve o foco ao confirmar", async () => {
    await tocar("Passo 1");
    await teclar(botao(/^Ala esquerda/), "Enter");
    await apertar(chave("Curvar"));
    await teclar(botao("Curva da corrida"), "ArrowRight", "ArrowRight");
    conferirLugar("alca", [6.35, 12]);
    const focos = jest.mocked(View.prototype.focus);
    focos.mockClear();
    await teclar(botao("Curva da corrida"), "Enter");
    expect(focos).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Curva da corrida" })).toBeNull();
  });
});

it("em tela baixa a quadra encolhe para os botões caberem, e não pula entre os painéis", async () => {
  await abrirEditor();
  const alturaDoPainel = () =>
    StyleSheet.flatten(screen.getByTestId("painel-do-editor").props.style).minHeight;
  expect(alturaDoPainel()).toBe(316);
  await fireEvent(screen.getByTestId("entorno"), "layout", {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 560 - 56 - 316 } },
  });
  const { width } = StyleSheet.flatten(screen.getByTestId("quadra").props.style);
  expect(width).toBeCloseTo(188 * (22.4 / 23.6), 3);
  await tocar("Passo 1");
  expect(alturaDoPainel()).toBe(316);
});
