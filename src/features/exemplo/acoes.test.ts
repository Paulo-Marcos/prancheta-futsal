import { descreverAcao } from "@/dominio/jogada/acaoDaPosicao";
import { POSICOES } from "@/dominio/jogada/jogada";
import { TATICAS_DE_EXEMPLO } from "./taticas";

const parado = "fica parado";

/** Por variante, um passo por linha: o que fazem F, D, E e P. */
const ACOES: Record<string, string[][]> = {
  "segundo-pau": [
    [parado, parado, parado, "corre e bloqueia"],
    [parado, parado, "corre", "bloqueia"],
    [parado, "passa", "recebe", parado],
    [parado, parado, "finaliza", parado],
  ],
  "bola-para-tras": [
    [parado, parado, parado, "corre e bloqueia"],
    [parado, parado, "corre", parado],
    ["corre e recebe", "passa", parado, parado],
    ["finaliza", parado, parado, parado],
  ],
  finaliza: [
    [parado, parado, parado, "corre e bloqueia"],
    [parado, parado, "corre", "bloqueia"],
    [parado, "passa", "corre e recebe", parado],
    [parado, parado, "conduz", parado],
    [parado, parado, "finaliza", parado],
  ],
  "devolve-para-tras": [
    [parado, parado, parado, "corre e bloqueia"],
    [parado, parado, "corre", "bloqueia"],
    [parado, "passa", "corre e recebe", parado],
    ["corre e recebe", parado, "passa", parado],
    ["finaliza", parado, parado, parado],
  ],
  "bola-no-pivo": [
    ["passa e corre", "recebe", parado, parado],
    ["corre", "conduz", parado, parado],
    [parado, "passa e corre", "recebe", parado],
    [parado, "corre", "conduz", "corre"],
    ["corre", "corre", "passa", "corre e recebe"],
    [parado, parado, parado, "finaliza"],
  ],
  "paralela-na-ala": [
    ["passa e corre", "recebe", parado, parado],
    ["corre", "conduz", parado, parado],
    ["corre e recebe", "passa", parado, "corre"],
    ["passa", parado, parado, "corre e recebe"],
    [parado, parado, parado, "finaliza"],
  ],
  "nas-costas": [
    ["recebe", "passa", parado, parado],
    [parado, "corre", parado, parado],
    ["passa", "recebe", parado, parado],
    [parado, "finaliza", parado, parado],
  ],
  "bola-de-ala-a-ala": [
    ["corre", "aperta", "corre", "corre"],
    ["corre", "corre", "corre", "aperta"],
    ["corre", "corre", "aperta", "corre"],
    ["corre", parado, parado, "corre"],
    [parado, "corre e rouba a bola", parado, parado],
  ],
  "bola-no-pivo-deles": [
    ["corre", "aperta", "corre", "corre"],
    ["aperta", parado, "corre", "corre"],
    [parado, "aperta", parado, parado],
    [parado, parado, parado, "corre e rouba a bola"],
  ],
  "saida-curta": [
    ["corre", parado, "corre", parado],
    ["recebe", parado, parado, parado],
    ["conduz", "corre", parado, parado],
    ["passa", "corre", "corre", "corre e recebe"],
    [parado, "corre", "corre e recebe", "passa"],
  ],
  "bola-longa-no-pivo": [
    ["corre", parado, parado, parado],
    [parado, "corre", "corre", "recebe"],
    ["corre", "corre e recebe", "corre", "passa"],
    ["corre", "conduz", "corre", "corre"],
  ],
  "passe-na-ponta": [
    [parado, parado, parado, "corre e rouba a bola"],
    ["corre", "corre", "corre", "conduz"],
    ["corre", "corre", "corre", parado],
    ["corre", "corre e recebe", "corre", "passa"],
    [parado, "passa", "corre e recebe", parado],
    [parado, "corre", "finaliza", parado],
  ],
  "conduz-e-finaliza": [
    [parado, parado, parado, "corre e rouba a bola"],
    ["corre", "corre", "corre", "conduz"],
    ["corre", "corre", "corre", "conduz"],
    [parado, "corre", "corre", "finaliza"],
  ],
};

const variantes = TATICAS_DE_EXEMPLO.flatMap((tatica) => tatica.variantes);

it("cobre todas as variantes de exemplo", () => {
  expect(variantes.map(({ id }) => id).sort()).toEqual(Object.keys(ACOES).sort());
});

it.each(variantes)("diz o que cada posição faz em $nome", ({ id, desenho }) => {
  const ditas = desenho.passos.map((_, i) =>
    POSICOES.map((posicao) => descreverAcao(desenho, i + 1, posicao)),
  );
  expect(ditas).toEqual(ACOES[id]!.map((passo) => passo.map((acao) => `Você ${acao}`)));
});
