import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

const ENDERECO = "EXPO_PUBLIC_SUPABASE_URL";
const CHAVE = "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
const valores = (nome) => ({
  [ENDERECO]: `https://${nome}.supabase.co`,
  [CHAVE]: `sb_publishable_${nome}`,
});
const escrever = (ambiente) =>
  Object.entries(ambiente)
    .map(([nome, valor]) => `${nome}="${valor}"\n`)
    .join("");
const RECADO = "recebido.json";
/** No lugar do Expo: anota o que recebeu e termina como o teste mandar. */
const EXPO_FALSO = `
  const { ${ENDERECO}: endereco, ${CHAVE}: chave, OUTRA } = process.env;
  const recebido = { argumentos: process.argv.slice(2), pasta: process.cwd(), endereco, chave, OUTRA };
  require("node:fs").writeFileSync("${RECADO}", JSON.stringify(recebido));
  if (process.env.FIM === "morto") process.kill(process.pid, "SIGKILL");
  process.exit(Number(process.env.FIM ?? 0));
`;

/** O script de verdade num projeto só deste teste, com os arquivos de ambiente que ele inventa. */
function exportar(t, { arquivos = {}, ambiente = {} } = {}) {
  const raiz = realpathSync(mkdtempSync(join(tmpdir(), "prancheta-exportar-")));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  mkdirSync(join(raiz, "scripts"));
  for (const nome of ["exportar-web.mjs", "preparar-web.mjs"]) {
    copyFileSync(new URL(`../../scripts/${nome}`, import.meta.url), join(raiz, "scripts", nome));
  }
  for (const [nome, texto] of Object.entries({
    ...arquivos,
    "node_modules/expo/bin/cli": EXPO_FALSO,
  })) {
    mkdirSync(dirname(join(raiz, nome)), { recursive: true });
    writeFileSync(join(raiz, nome), texto);
  }
  // Os valores de quem roda o teste não entram.
  const env = { ...process.env };
  for (const nome of [ENDERECO, CHAVE]) delete env[nome];
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [join(raiz, "scripts/exportar-web.mjs")],
    { cwd: tmpdir(), encoding: "utf8", timeout: 20_000, env: { ...env, ...ambiente } },
  );
  const recado = join(raiz, RECADO);
  const recebido = existsSync(recado) ? JSON.parse(readFileSync(recado, "utf8")) : null;
  return { raiz, status, saida: stdout + stderr, recebido };
}
const queChegou = ({ recebido }) => ({ [ENDERECO]: recebido.endereco, [CHAVE]: recebido.chave });

test("o Expo recebe os valores aparados, na pasta do projeto, com o resto do ambiente", (t) => {
  const ambiente = {
    [ENDERECO]: "  https://a.supabase.co/ \n",
    [CHAVE]: "\tsb_publishable_a ",
    OUTRA: "fica",
  };
  const exportado = exportar(t, { ambiente });
  assert.equal(exportado.status, 0, exportado.saida);
  assert.deepEqual(exportado.recebido, {
    argumentos: ["export", "--platform", "web"],
    pasta: exportado.raiz,
    endereco: "https://a.supabase.co",
    chave: "sb_publishable_a",
    OUTRA: "fica",
  });
  assert.match(exportado.saida, /Equipe ligada/);
  assert.equal(exportado.saida.includes("sb_publishable_a"), false, "mostrou a chave");
});

test("sem valor nenhum, o Expo recebe os dois vazios e a equipe sai desligada", (t) => {
  const exportado = exportar(t);
  assert.equal(exportado.status, 0, exportado.saida);
  assert.deepEqual(queChegou(exportado), { [ENDERECO]: "", [CHAVE]: "" });
  assert.match(exportado.saida, /Equipe desligada/);
});

test("a exportação que falha não passa por boa", (t) => {
  for (const [fim, esperado] of [
    ["7", 7],
    ["morto", 1],
  ]) {
    const { status, saida } = exportar(t, { ambiente: { FIM: fim } });
    assert.equal(status, esperado);
    assert.doesNotMatch(saida, /Equipe (des)?ligada/);
  }
});

test("lê os arquivos de ambiente na ordem do Expo, e o ambiente vale mais que todos", (t) => {
  const doMaisForte = [".env.production.local", ".env.local", ".env.production", ".env"];
  const nomes = ["um", "dois", "tres", "quatro"];
  for (const [i, nome] of nomes.entries()) {
    const arquivos = Object.fromEntries(
      doMaisForte.slice(i).map((arquivo, j) => [arquivo, escrever(valores(nomes[i + j]))]),
    );
    assert.deepEqual(queChegou(exportar(t, { arquivos })), valores(nome), doMaisForte[i]);
    const ambiente = valores("ambiente");
    assert.deepEqual(queChegou(exportar(t, { arquivos, ambiente })), ambiente);
  }
});

test("cada valor pode vir de um arquivo, e vazio no ambiente também vale mais", (t) => {
  const { [ENDERECO]: endereco, [CHAVE]: chave } = valores("junto");
  const arquivos = {
    ".env": escrever({ [ENDERECO]: endereco }),
    ".env.local": escrever({ [CHAVE]: ` ${chave} ` }),
  };
  assert.deepEqual(queChegou(exportar(t, { arquivos })), valores("junto"));
  const { status, recebido, saida } = exportar(t, { arquivos, ambiente: { [CHAVE]: "" } });
  assert.deepEqual([status, recebido], [1, null], "exportou pela metade");
  assert.equal(saida.includes(chave), false, "mostrou a chave");
});
