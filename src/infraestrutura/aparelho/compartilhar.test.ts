import { Platform, Share } from "react-native";
import { copiar, enderecoCompleto, enviar, podeCopiar, podeEnviar } from "./compartilhar";

const LINK = "https://site.exemplo/recebida#abc";
const ENVIOU = { action: "sharedAction", activityType: undefined };
const noAparelho = (sistema: typeof Platform.OS) => jest.replaceProperty(Platform, "OS", sistema);

afterEach(() => {
  jest.restoreAllMocks();
  Reflect.deleteProperty(navigator, "clipboard");
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(window, "location");
});

describe("fora do navegador", () => {
  it("o link leva ao site, e quem copia é a folha do sistema", () => {
    noAparelho("ios");
    expect(enderecoCompleto("/recebida#abc")).toBe(
      "https://paulo-marcos.github.io/prancheta-futsal/recebida#abc",
    );
    expect([podeEnviar(), podeCopiar()]).toEqual([true, false]);
  });

  it("no Android o endereço vai dentro do texto, que é só o que segue adiante", async () => {
    noAparelho("android");
    const folha = jest.spyOn(Share, "share").mockResolvedValue(ENVIOU);
    expect(await enviar("Diagonal", LINK)).toBe(true);
    expect(folha.mock.calls[0]![0]).toMatchObject({ message: `Diagonal\n${LINK}` });
  });
});

describe("no navegador", () => {
  beforeEach(() => void noAparelho("web"));

  it("o link sai com a pasta do site, sem a qual o endereço não existe", () => {
    jest.replaceProperty(process, "env", { ...process.env, EXPO_BASE_URL: "/prancheta-futsal" });
    Object.assign(window, { location: { origin: "https://site.exemplo" } });
    expect(enderecoCompleto("/recebida#abc")).toBe(
      "https://site.exemplo/prancheta-futsal/recebida#abc",
    );
  });

  it("só oferece enviar onde existe a folha do sistema", () => {
    expect([podeEnviar(), podeCopiar()]).toEqual([false, true]);
    Object.assign(navigator, { share: jest.fn() });
    expect(podeEnviar()).toBe(true);
  });

  it("manda o nome e o endereço, sem repetir o endereço no texto", async () => {
    const folha = jest.spyOn(Share, "share").mockResolvedValue(ENVIOU);
    expect(await enviar("Diagonal", LINK)).toBe(true);
    expect(folha).toHaveBeenCalledWith({ title: "Diagonal", message: "Diagonal", url: LINK });
  });

  it("desistir de enviar não é falha, mas não conseguir abrir é", async () => {
    const folha = jest.spyOn(Share, "share");
    folha.mockRejectedValueOnce(Object.assign(new Error("fechou"), { name: "AbortError" }));
    expect(await enviar("Diagonal", LINK)).toBe(true);
    folha.mockRejectedValueOnce(Object.assign(new Error("não"), { name: "NotAllowedError" }));
    expect(await enviar("Diagonal", LINK)).toBe(false);
  });

  it("diz se copiou, se o navegador recusou ou se nem sabe copiar", async () => {
    expect(await copiar(LINK)).toBe(false);
    const writeText = jest.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
    Object.assign(navigator, { clipboard: { writeText } });
    expect(await copiar(LINK)).toBe(true);
    expect(writeText).toHaveBeenCalledWith(LINK);
    expect(await copiar(LINK)).toBe(false);
  });
});
