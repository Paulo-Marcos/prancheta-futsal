import type { PlatformOSType } from "react-native";

const ENDERECO = "https://banco.test";
const antes = process.env;

function ler(so: PlatformOSType, valores: Record<string, string>): boolean {
  process.env = { ...antes, ...valores };
  let ligada = false;
  jest.isolateModules(() => {
    jest.doMock("react-native", () => ({
      Platform: { OS: so },
      // O Expo procura por ele ao ligar o registro de erros.
      TurboModuleRegistry: { get: () => null },
    }));
    ligada = jest.requireActual<typeof import("./configuracao")>("./configuracao").EQUIPE_LIGADA;
  });
  process.env = antes;
  return ligada;
}

const [URL, CHAVE] = ["EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY"];

it("só liga no navegador e com os dois valores", () => {
  expect(ler("web", { [URL]: ENDERECO, [CHAVE]: "publica" })).toBe(true);
  expect(ler("web", {})).toBe(false);
  expect(ler("web", { [URL]: ENDERECO })).toBe(false);
  expect(ler("web", { [CHAVE]: "publica" })).toBe(false);
  // No CI, valor que não existe chega como texto vazio.
  expect(ler("web", { [URL]: "", [CHAVE]: "" })).toBe(false);
  expect(ler("android", { [URL]: ENDERECO, [CHAVE]: "publica" })).toBe(false);
});
