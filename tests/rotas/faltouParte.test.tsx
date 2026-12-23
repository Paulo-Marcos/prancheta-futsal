import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { escreverLink } from "@/dominio/link/link";
import { ligarPacote } from "@/compartilhado/lugar/pacote";
import { buscarDaEquipe } from "@/features/levar/buscarDaEquipe";
import { guardarRascunho } from "@/infraestrutura/equipe/rascunhos";
import { EQUIPE, montarServidor, montarTatica } from "./servidorDeMentira";

/**
 * O código de quem tem equipe chega depois da primeira tela, e pode não chegar. Nenhuma tela pode se
 * passar pela de quem não tem equipe, nem tocar no que a pessoa ainda não enviou.
 */
jest.mock("@/infraestrutura/equipe/configuracao", () => ({ EQUIPE_LIGADA: true }));

/** Se saiu versão nova, a parte de antes não volta: só abrindo o app outra vez. */
const FECHE = /tente de novo\. Se continuar assim, feche o app e abra outra vez/;
const EXEMPLO = "Escanteio com bloqueio";
const buscar = jest.mocked(buscarDaEquipe);
const naoChega = () => buscar.mockRejectedValue(new Error("sem sinal"));
const passar = () => act(async () => jest.advanceTimersByTime(1000));
async function abrir(initialUrl: string) {
  const pagina = await renderRouter("./app", { initialUrl });
  await passar();
  await passar();
  return pagina;
}
async function tocar(name: string | RegExp) {
  await fireEvent.press(screen.getAllByRole("button", { name }).at(-1)!);
  await passar();
  await passar();
}
const tudo = async () =>
  Object.fromEntries(await AsyncStorage.multiGet(await AsyncStorage.getAllKeys()));

const chega = buscar.getMockImplementation()!;
beforeEach(async () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 21, 15) });
  await AsyncStorage.clear();
  // Como abrir o app: nada chegou ainda.
  ligarPacote(buscarDaEquipe);
  buscar.mockClear();
});
afterEach(() => {
  buscar.mockReset().mockImplementation(chega);
  jest.useRealTimers();
});

async function comRascunho() {
  const servidor = montarServidor("editor");
  servidor.por(montarTatica("a1", "Saída nossa"));
  await servidor.entrar();
  await guardarRascunho(
    { equipeId: EQUIPE, pessoaId: "Edi" },
    { tipo: "tatica", registro: montarTatica("a1", "Do Edi"), revisao: "r1", pronto: true },
  );
  return tudo();
}

it.each([
  "/",
  "/treinos",
  "/criar/quadra?nome=Nova&tipo=Rotação&formacao=3-1",
  "/treinos/novo",
  "/tatica/a1",
  "/tatica/a1/editar",
  escreverLink(montarTatica("x", "Do link")),
])("%s diz que a equipe não abriu, e não toca em nada", async (rota) => {
  const antes = await comRascunho();
  naoChega();
  await abrir(rota);
  expect(screen.getByText("A equipe não abriu")).toBeOnTheScreen();
  expect(screen.getByText(FECHE)).toBeOnTheScreen();
  expect(screen.queryByText(EXEMPLO)).toBeNull();
  expect(
    screen.queryByRole("button", { name: /^(Criar tática|Guardar|Concluir|Salvar.*)$/ }),
  ).toBeNull();
  expect(await tudo()).toEqual(antes);
});

it("tentar de novo busca outra vez, e o que esperava está lá", async () => {
  await comRascunho();
  naoChega();
  await abrir("/");
  buscar.mockImplementation(chega);
  await tocar("Tentar de novo");
  expect(screen.getByText("Saída nossa")).toBeOnTheScreen();
  expect(screen.getByText("Você mudou Do Edi")).toBeOnTheScreen();
});

it("quem não tem equipe nem chega a pedir", async () => {
  naoChega();
  await abrir("/");
  expect(screen.getByText(EXEMPLO)).toBeOnTheScreen();
  await screen.unmount();
  await abrir("/treinos");
  expect(screen.queryByText("A equipe não abriu")).toBeNull();
  expect(buscar).not.toHaveBeenCalled();
});

it("o que ficou por enviar sem ninguém dentro aparece no celular", async () => {
  await guardarRascunho(
    { equipeId: EQUIPE, pessoaId: "Edi" },
    { tipo: "tatica", registro: montarTatica("a1", "Do Edi"), revisao: "r1", pronto: false },
  );
  await abrir("/");
  expect(screen.getByText("Do Edi")).toBeOnTheScreen();
  expect(screen.getByText(EXEMPLO)).toBeOnTheScreen();
});
