// Todo código que o banco documenta para a tela explicar tem de estar entre os que o app conhece. A
// frase de cada um o TypeScript cobra em src/features/equipe/frases.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CODIGOS_DO_BANCO } from "./apoio/doApp.mjs";

test("o app conhece todos os códigos de erro do README do banco", () => {
  const leiame = readFileSync(new URL("../../supabase/README.md", import.meta.url), "utf8");
  const [, tabela] = leiame.split("## Erros que a tela explica");
  const codigos = [...tabela.split("\n## ")[0].matchAll(/^\| `(\w+)`/gm)].map(([, nome]) => nome);
  assert.ok(codigos.length >= 10, "a tabela do README mudou de formato");
  assert.deepEqual(
    codigos.filter((codigo) => !CODIGOS_DO_BANCO.includes(codigo)),
    [],
  );
});
