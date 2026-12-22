// A regra de camada só vale se reprovar de verdade; isto prova que reprova.
// Roda no node:test porque o ESLint carrega a configuração por import dinâmico,
// que o Jest não aceita.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";

const eslint = new ESLint();

async function violacoes(codigo, arquivo) {
  const [resultado] = await eslint.lintText(codigo, { filePath: arquivo });
  return resultado.messages.filter((m) => m.ruleId === "no-restricted-imports").length;
}

const PROIBIDOS = [
  ["domínio importando React", "react", "src/dominio/x.ts"],
  ["domínio importando React Native", "react-native", "src/dominio/x.ts"],
  ["domínio importando Supabase", "@supabase/supabase-js", "src/dominio/jogada/x.ts"],
  ["domínio importando tela", "@/features/taticas", "src/dominio/x.ts"],
  [
    "domínio importando tela por caminho relativo",
    "../../features/taticas/x",
    "src/dominio/jogada/x.ts",
  ],
  ["feature importando feature", "@/features/equipe", "src/features/taticas/x.ts"],
  ["feature falando com o Supabase", "@supabase/supabase-js", "src/features/taticas/x.ts"],
  ["compartilhado importando feature", "@/features/taticas", "src/compartilhado/x.ts"],
];

for (const [caso, modulo, arquivo] of PROIBIDOS) {
  test(`o lint reprova ${caso}`, async () => {
    assert.equal(await violacoes(`import "${modulo}";`, arquivo), 1);
  });
}

test("o lint aceita feature usando o domínio", async () => {
  assert.equal(
    await violacoes('import "@/dominio/jogada/quadro";', "src/features/taticas/x.ts"),
    0,
  );
});

test("o lint reprova onPress em Link com asChild, que na web recarrega a página", async () => {
  const contar = async (codigo) => {
    const [{ messages }] = await eslint.lintText(codigo, {
      filePath: "src/features/taticas/x.tsx",
    });
    return messages.filter((m) => m.ruleId === "no-restricted-syntax").length;
  };
  assert.equal(await contar('<Link href="/" onPress={ir} asChild><Botao /></Link>;'), 1);
  assert.equal(await contar('<Link href="/" asChild><Botao onPress={ir} /></Link>;'), 0);
});
