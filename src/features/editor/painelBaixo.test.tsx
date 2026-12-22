import { fireEvent, screen } from "@testing-library/react-native";
import { StyleSheet, View } from "react-native";
import type { Parte } from "@/dominio/quadra/medidas";
import { criarTatica } from "@/dominio/tatica/criar";
import {
  abrirEditor,
  aoSalvar,
  apertar,
  botao,
  camada,
  campo,
  chave,
  gravado,
  passarOEco,
  teclar,
  tentarSair,
  tocar,
  tocarDeRelance,
  tocarNaPeca,
  TODA,
} from "./editorDeTeste";

jest.mock("expo-router", () =>
  jest.requireActual<typeof import("./rotasDeTeste")>("./rotasDeTeste").simularRotas(),
);
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

afterEach(() => jest.restoreAllMocks());
beforeEach(() => {
  jest.clearAllMocks();
  aoSalvar.mockResolvedValue(true);
});

const PIVO = [10, 21] as const;
const VAZIO = [18, 10] as const;
const TEXTO = "O que acontece neste passo";

const abrir = (parte: Parte = "inteira", formacao: "3-1" | "1-2-1" = "3-1") =>
  abrirEditor(
    criarTatica({ id: "a", nome: "A", tipo: "Rotação", parte, formacao }),
    true,
    parte === "inteira" ? TODA : undefined,
  );
async function abrirNoPasso() {
  await abrir();
  await tocar("Gravar o primeiro passo");
}
const existe = (nome: string | RegExp) => screen.queryByRole("button", { name: nome }) !== null;
/** O botão da linha, atrás da folha, tem o mesmo nome do campo. */
const escreverNaFolha = (texto: string) =>
  fireEvent.changeText(screen.getAllByLabelText(TEXTO).at(-1)!, texto);
const alturaDaLinha = () =>
  StyleSheet.flatten(screen.getByTestId("linha-do-painel").props.style).height;

it("a linha é o texto do passo; com uma peça escolhida, vira as ferramentas", async () => {
  await abrirNoPasso();
  expect(botao(TEXTO)).toBeOnTheScreen();
  expect(existe("Dar a bola")).toBe(false);
  await tocarNaPeca(PIVO);
  expect(botao("Dar a bola")).toBeOnTheScreen();
  expect(chave("Curvar")).toBeOnTheScreen();
  expect(chave("Bloquear")).toBeOnTheScreen();
  expect(botao("Texto")).toBeOnTheScreen();
  expect(existe(TEXTO)).toBe(false);
  await tocarNaPeca(VAZIO);
  expect(botao(TEXTO)).toBeOnTheScreen();
});

it("tem a mesma altura em todo estado, para a quadra não se mexer", async () => {
  await abrir();
  const alturas = [alturaDaLinha()];
  await tocar("Gravar o primeiro passo");
  alturas.push(alturaDaLinha());
  await tocarNaPeca(PIVO);
  alturas.push(alturaDaLinha());
  await tocar("Dar a bola");
  alturas.push(alturaDaLinha());
  await tocar("Cancelar");
  await apertar(chave("Curvar"));
  alturas.push(alturaDaLinha());
  expect(alturas).toEqual([48, 48, 48, 48, 48]);
});

it("o texto se escreve na folha do passo, e fechar não o perde", async () => {
  await abrirNoPasso();
  await tocarNaPeca(PIVO);
  await tocarNaPeca(VAZIO);
  await tocar(TEXTO);
  expect(screen.getByRole("heading", { name: "Passo 1" })).toBeOnTheScreen();
  await escreverNaFolha("P segura.");
  await tocar("Pronto");
  expect(screen.queryByText("Pronto")).toBeNull();
  expect(botao(`${TEXTO}: P segura.`)).toHaveTextContent("P segura.");
  await tocar(`${TEXTO}: P segura.`);
  expect(screen.getByDisplayValue("P segura.")).toBeOnTheScreen();
  await escreverNaFolha("P gira.");
  await tocar("Fechar");
  expect(botao(`${TEXTO}: P gira.`)).toBeOnTheScreen();
});

it("com uma peça escolhida, “Texto” abre a mesma folha e a peça continua escolhida", async () => {
  await abrirNoPasso();
  await tocarNaPeca(PIVO);
  await tocar("Texto");
  await escreverNaFolha("P segura.");
  await tocar("Pronto");
  expect(botao("Dar a bola")).toBeOnTheScreen();
  await tocarNaPeca(VAZIO);
  expect(botao(`${TEXTO}: P segura.`)).toBeOnTheScreen();
});

it("pelo teclado, fechar a folha devolve o foco ao botão que a abriu", async () => {
  await abrirNoPasso();
  await teclar(botao(/^Pivô/), "Enter");
  await tocar("Texto");
  const focar = jest.spyOn(View.prototype, "focus");
  await teclar(screen.getAllByText("Pronto")[0]!, "Enter");
  await tocar("Pronto");
  const quem = focar.mock.contexts.at(-1) as unknown as { props: Record<string, unknown> };
  expect(quem.props["aria-label"] ?? quem.props.accessibilityLabel).toBe("Texto");
});

it("cada ida à folha do texto se desfaz sozinha", async () => {
  await abrirNoPasso();
  await tocar(TEXTO);
  await escreverNaFolha("P");
  await escreverNaFolha("P segura.");
  await tocar("Pronto");
  await tocar(`${TEXTO}: P segura.`);
  await escreverNaFolha("P gira.");
  await tocar("Pronto");
  await tocar("Desfazer");
  expect(botao(`${TEXTO}: P segura.`)).toBeOnTheScreen();
  await tocar("Desfazer");
  expect(botao(TEXTO)).toBeOnTheScreen();
});

it("no início, as duas chaves dividem a linha", async () => {
  await abrir();
  await apertar(chave("Nosso goleiro"));
  await apertar(chave("Adversários"));
  expect(Object.keys((await gravado()).inicio.pecas).sort()).toEqual(["D", "E", "F", "P"]);
});

it("“Dar a bola” pergunta na linha, e Cancelar volta às ferramentas", async () => {
  await abrirNoPasso();
  await tocarNaPeca(PIVO);
  await tocar("Dar a bola");
  expect(screen.getByText(/^Quem recebe\?/)).toBeOnTheScreen();
  expect(existe("Próximo passo")).toBe(false);
  await tocar("Cancelar");
  expect(botao("Dar a bola")).toBeOnTheScreen();
  expect(botao("Próximo passo")).toBeOnTheScreen();
});

it("o aviso toma a linha, e um toque duplo não o fecha nem aciona o que vem depois", async () => {
  await abrirNoPasso();
  await tocarNaPeca(PIVO);
  await apertar(chave("Curvar"));
  const aviso = "Arraste a peça antes de curvar a corrida. Fechar aviso";
  passarOEco();
  jest.restoreAllMocks();
  await tocarDeRelance(botao(aviso));
  expect(botao(aviso)).toBeOnTheScreen();
  passarOEco();
  await tocarDeRelance(botao(aviso));
  await tocarDeRelance(botao("Dar a bola"));
  expect(screen.queryByText(/^Quem recebe\?/)).toBeNull();
  expect(botao("Dar a bola")).toBeOnTheScreen();
});

it("nem o toque duplo que fecha o aviso em cima de “Texto” abre a folha", async () => {
  await abrirNoPasso();
  await tocarNaPeca(PIVO);
  await apertar(chave("Curvar"));
  passarOEco();
  await tocarDeRelance(botao(/Fechar aviso$/));
  await tocarDeRelance(botao("Texto"));
  expect(screen.queryByText("Pronto")).toBeNull();
  passarOEco();
  await tocarDeRelance(botao("Texto"));
  expect(screen.getByText("Pronto")).toBeOnTheScreen();
});

it("pelo teclado, Esc larga a peça e devolve o texto do passo", async () => {
  await abrirNoPasso();
  await teclar(botao(/^Pivô/), "Enter");
  expect(botao("Dar a bola")).toBeOnTheScreen();
  await teclar(screen.getByText("Dar a bola"), "Escape");
  expect(botao(TEXTO)).toBeOnTheScreen();
});

it("voltar, no aparelho, fecha a folha e não pergunta se a pessoa quer sair", async () => {
  await abrirNoPasso();
  await tocar(TEXTO);
  await escreverNaFolha("P segura.");
  await tentarSair();
  expect(screen.queryByText("Pronto")).toBeNull();
  expect(screen.queryByText("Salvar e sair")).toBeNull();
  expect(botao(`${TEXTO}: P segura.`)).toBeOnTheScreen();
  await tentarSair();
  expect(screen.getByText("Salvar e sair")).toBeOnTheScreen();
});

it("a orientação que não cabe no painel está nas opções do passo", async () => {
  await abrir();
  await tocar("Mais opções do passo");
  expect(screen.getByText("Arraste as peças. Toque em uma para dar a bola.")).toBeOnTheScreen();
});

it("nas outras partes o painel é o de sempre", async () => {
  await abrir("ataque");
  expect(screen.getByText("Monte a posição inicial")).toBeOnTheScreen();
  await tocar("Gravar o primeiro passo");
  expect(screen.queryByTestId("linha-do-painel")).toBeNull();
  expect(campo(TEXTO)).toBeOnTheScreen();
  expect(camada("F")).toBeTruthy();
});
