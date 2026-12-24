import { explicarResposta, LICOES_DO_TREINO } from "./frases";

const responder = (acertou: boolean, ficaParado: boolean) => ({
  acertou,
  ficaParado,
  distanciaEmMetros: 1,
});

it("cada resposta ensina uma coisa, e a de quem erra não é a de quem acerta", () => {
  expect(explicarResposta(responder(true, false), false)).toBe(
    "Até 2 m de distância conta como certo.",
  );
  expect(explicarResposta(responder(false, false), false)).toMatch(/^O círculo tracejado/);
  expect(explicarResposta(responder(false, false), true)).toMatch(/você sai do lugar/);
  expect(explicarResposta(responder(true, true), true)).toMatch(/^Nem todo passo é de correr/);
  expect(explicarResposta(responder(false, true), false)).toMatch(/toque em Fico parado/);
  expect(new Set(LICOES_DO_TREINO).size).toBe(5);
});
