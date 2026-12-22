import { repeteONome } from "./exclusao";

describe("escrever o nome para excluir", () => {
  it.each(["Leões do Bairro", "leoes do bairro", "  LEÕES do Bairro ", "Leo\u0303es do Bairro"])(
    "aceita %j",
    (escrito) => expect(repeteONome("Leões do Bairro", escrito)).toBe(true),
  );

  it.each(["", "   ", "Leões", "Leões do Bairro 2", "Leões doBairro"])("não aceita %j", (escrito) =>
    expect(repeteONome("Leões do Bairro", escrito)).toBe(false),
  );

  it("um nome só de acentos não se confirma sem escrever nada", () => {
    expect(repeteONome("^^", "")).toBe(false);
    expect(repeteONome("^^", "^^")).toBe(true);
  });
});
