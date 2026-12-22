// Exporta o site, depois de conferir os dois valores públicos do banco. Antes, um valor torto saía numa
// exportação que parecia boa: a equipe quebrada na mão das pessoas, ou desligada sem ninguém saber.
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseEnv } from "node:util";
import { temChaveSecreta } from "./preparar-web.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const ENDERECO = "EXPO_PUBLIC_SUPABASE_URL";
const CHAVE = "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
/** Os arquivos que o Expo lê ao exportar, do que mais vale ao que menos vale. */
const ARQUIVOS = [".env.production.local", ".env.local", ".env.production", ".env"];

/**
 * Os dois valores sem sobras, ou os dois vazios, que é a equipe desligada. Nenhum aviso mostra o que
 * veio: quem troca um campo pelo outro poria a chave no registro da exportação.
 */
export function conferirValores(ambiente) {
  const endereco = (ambiente[ENDERECO] ?? "").trim();
  const chave = (ambiente[CHAVE] ?? "").trim();
  if (!endereco && !chave) return { [ENDERECO]: "", [CHAVE]: "" };
  if (!endereco || !chave) {
    const [veio, falta] = endereco ? [ENDERECO, CHAVE] : [CHAVE, ENDERECO];
    throw new Error(`${veio} veio preenchida e ${falta}, não. Preencha as duas, ou nenhuma.`);
  }
  if (temChaveSecreta(`${endereco} ${chave}`)) {
    throw new Error(
      `${CHAVE} trouxe uma chave secreta do banco, que dá acesso a tudo. ` +
        "Troque-a pela publicável (sb_publishable_…) e gere uma secreta nova no painel do Supabase.",
    );
  }
  if (!ehPublica(chave)) {
    throw new Error(`${CHAVE} não é uma chave publicável: ela começa por sb_publishable_.`);
  }
  return { [ENDERECO]: lerEndereco(endereco), [CHAVE]: chave };
}

function lerEndereco(texto) {
  const url = URL.canParse(texto) ? new URL(texto) : null;
  // As provas no navegador usam um banco falso nesta máquina.
  const daMaquina = url?.protocol === "http:" && url.hostname === "127.0.0.1";
  const soOrigem = url && [url.origin, `${url.origin}/`].includes(url.href);
  if (!soOrigem || (url.protocol !== "https:" && !daMaquina)) {
    throw new Error(
      `${ENDERECO} não é o endereço do projeto: deve ser como https://CODIGO-DO-PROJETO.supabase.co, sem mais nada.`,
    );
  }
  return url.origin;
}

/** A de agora, ou a "anon" de antes, que é um JWT e diz de quem é. */
function ehPublica(chave) {
  if (/^sb_publishable_[\w-]+$/.test(chave)) return true;
  const [, dados] = chave.match(/^eyJ[\w-]+\.([\w-]+)\.[\w-]+$/) ?? [];
  try {
    return JSON.parse(Buffer.from(dados, "base64url").toString("utf8")).role === "anon";
  } catch {
    return false;
  }
}

function lerAmbiente() {
  const dosArquivos = ARQUIVOS.map((nome) => join(RAIZ, nome))
    .filter(existsSync)
    .map((caminho) => parseEnv(readFileSync(caminho, "utf8")));
  // O ambiente vale mais que os arquivos, como no Expo.
  return Object.assign({}, ...dosArquivos.reverse(), process.env);
}

function exportar() {
  let valores;
  try {
    valores = conferirValores(lerAmbiente());
  } catch ({ message }) {
    console.error(`A exportação parou. ${message}`);
    process.exit(1);
  }
  const expo = createRequire(import.meta.url).resolve("expo/bin/cli");
  const { status } = spawnSync(process.execPath, [expo, "export", "--platform", "web"], {
    cwd: RAIZ,
    env: { ...process.env, ...valores },
    stdio: "inherit",
    timeout: 15 * 60_000,
  });
  if (status !== 0) process.exit(status ?? 1);
  console.log(valores[ENDERECO] ? "Equipe ligada nesta exportação." : "Equipe desligada.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) exportar();
