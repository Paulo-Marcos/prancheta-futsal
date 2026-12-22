import { tentarGuardar } from "./tentarGuardar";

it.each([
  ["QuotaExceededError", "O aparelho não guardou. Libere espaço e tente de novo."],
  ["TypeError", "O aparelho não guardou. Tente de novo."],
])("falhou com %s: só fala em espaço quando é o que falta", async (name, recado) => {
  const erro = Object.assign(new Error("motivo"), { name });
  expect(await tentarGuardar(() => Promise.reject(erro))).toBe(recado);
});

it("recusado sem erro pede só para tentar de novo, e guardado não diz nada", async () => {
  expect(await tentarGuardar(async () => false)).toBe("O aparelho não guardou. Tente de novo.");
  expect(await tentarGuardar(async () => true)).toBeNull();
});
