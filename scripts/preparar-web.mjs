// Deixa a exportação pronta para o GitHub Pages e reprova link que sairia quebrado.
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Endereços que a página carrega e que não existem na pasta do site. */
export function acharQuebrados(html, base, existe) {
  const enderecos = [...html.matchAll(/\s(?:href|src)="(\/[^"]*)"/g)].map(([, url]) => url);
  return enderecos.filter((url) => !estaNoSite(url, base, existe));
}

/** O mesmo para o manifesto, onde cada endereço vale a partir da pasta dele. */
export function acharQuebradosNoManifesto({ id, start_url, scope, icons }, base, existe) {
  const enderecos = [start_url, scope, ...icons.map(({ src }) => src)].map(
    (url) => new URL(url, `https://site${base}/manifest.webmanifest`).pathname,
  );
  // O id é a exceção: o navegador o resolve contra a origem, dividida com outros sites do dono.
  if (id !== undefined) enderecos.push(new URL(id, "https://site").pathname);
  return enderecos.filter((url) => !estaNoSite(url, base, existe));
}

/**
 * Casca sem conteúdo para rota que não virou arquivo, como a de uma tática criada no
 * aparelho. Sem isso, a pessoa veria "não encontrada" piscar até o app abrir a rota certa.
 */
export function esvaziarCasca(html) {
  const vazia = html
    .replace(
      /<div id="root">[\s\S]*<\/div>(?=<style id="expo-generated-fonts">)/,
      '<div id="root"></div>',
    )
    .replace("globalThis.__EXPO_ROUTER_HYDRATE__=true;", "");
  if (!vazia.includes('<div id="root"></div>') || vazia.includes("__EXPO_ROUTER_HYDRATE__")) {
    throw new Error("A página exportada mudou de formato: reveja esvaziarCasca.");
  }
  return vazia;
}

/**
 * Põe a versão no endereço do código. O nome que o Expo dá não basta: o do arquivo de entrada não é
 * a soma do conteúdo dele, e um endereço com dois conteúdos misturaria versões no navegador.
 */
export function marcarVersao(dist) {
  const nomes = listar(dist).filter((nome) => nome !== "sw.js");
  const partes = nomes.map((nome) => `${nome} ${somar(readFileSync(join(dist, nome)))}`);
  const versao = createHash("sha256").update(partes.join("\n")).digest("hex").slice(0, 12);

  renameSync(join(dist, CODIGO, "web"), join(dist, CODIGO, versao));
  for (const nome of listar(dist).filter((nome) => /\.(html|js)$/.test(nome) && nome !== "sw.js")) {
    const texto = readFileSync(join(dist, nome), "utf8");
    writeFileSync(join(dist, nome), texto.replaceAll(`${CODIGO}/web/`, `${CODIGO}/${versao}/`));
  }
  return versao;
}

/** Tudo de que o app precisa para abrir sem internet, com a soma que confere cada arquivo. */
export function listarArquivos(dist) {
  const doApp = listar(dist).filter((nome) => !FORA_DA_LISTA.test(nome));
  return Object.fromEntries(doApp.map((nome) => [nome, somar(readFileSync(join(dist, nome)))]));
}

/** Endereços de arquivo citados no código ou na página que ficariam sem abrir sem internet. */
export function acharForaDaLista(texto, base, arquivos) {
  const citados = [...texto.matchAll(/["'(](\/[^"'()\s\\]*\.\w+)["')]/g)].map(([, url]) => url);
  return citados.filter(
    (url) => url.startsWith(`${base}/`) && !Object.hasOwn(arquivos, url.slice(base.length + 1)),
  );
}

/**
 * Chave do banco que manda em tudo, posta por engano no lugar da pública. Só diz que achou: escrever a
 * chave no registro da exportação a mostraria a mais gente.
 */
export function temChaveSecreta(texto) {
  if (/sb_secret_\w/.test(texto)) return true;
  return [...texto.matchAll(/eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+/g)].some(([, dados]) =>
    /"role"\s*:\s*"service_role"/.test(Buffer.from(dados, "base64url").toString("utf8")),
  );
}

const CODIGO = "_expo/static/js";

/**
 * O próprio service worker, o mapa de rotas do Expo e as páginas de rota com parâmetro: essas o
 * GitHub Pages também não usa, porque serve a 404.html.
 */
const FORA_DA_LISTA =
  /^(sw\.js|versao\.json|_expo\/\.routes\.json)$|^\+not-found\.html$|\[.*\.html$/;

function listar(dist) {
  return readdirSync(dist, { recursive: true })
    .filter((nome) => statSync(join(dist, nome)).isFile())
    .map((nome) => nome.split(sep).join("/"))
    .sort();
}

function somar(conteudo) {
  return createHash("sha256").update(conteudo).digest("base64");
}

function estaNoSite(url, base, existe) {
  const [caminho] = decodeURI(url).split(/[?#]/);
  if (caminho !== base && !caminho.startsWith(`${base}/`)) return false;
  const dentro = caminho.slice(base.length).replace(/\/$/, "");
  return [dentro, `${dentro}.html`, `${dentro}/index.html`].some((nome) => nome && existe(nome));
}

/** Deixa a pasta pronta e diz a versão, as páginas e o que sairia quebrado. */
export function prepararPasta(dist, { base, semInternet }) {
  const ler = (nome) => readFileSync(join(dist, nome), "utf8");
  const existe = (caminho) => existsSync(join(dist, caminho));

  writeFileSync(join(dist, "404.html"), esvaziarCasca(ler("+not-found.html")));
  if (!semInternet)
    copyFileSync(join(RAIZ, "scripts/desligar-sem-internet.js"), join(dist, "sw.js"));

  const versao = marcarVersao(dist);
  const arquivos = listarArquivos(dist);
  // Vai também com a chave desligada: quem ainda tem o service worker de antes pergunta por ela.
  writeFileSync(join(dist, "versao.json"), JSON.stringify({ versao, arquivos }));

  const nomes = listar(dist);
  const comChave = nomes.filter((nome) => /\.(html|js)$/.test(nome) && temChaveSecreta(ler(nome)));
  if (comChave.length > 0) {
    throw new Error(
      "EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY trouxe uma chave secreta do banco, que dá acesso a tudo. " +
        "Troque-a pela publicável (sb_publishable_…) e gere uma secreta nova no painel do Supabase. " +
        `Não publique esta exportação. Onde ela está: ${comChave.join(", ")}`,
    );
  }
  const paginas = nomes.filter((nome) => nome.endsWith(".html"));
  const manifesto = JSON.parse(ler("manifest.webmanifest"));
  const quebrados = [
    ...paginas.flatMap((pagina) =>
      acharQuebrados(ler(pagina), base, existe).map((url) => `${pagina}: ${url}`),
    ),
    ...nomes
      .filter((nome) => /\.(html|js)$/.test(nome))
      .flatMap((nome) =>
        acharForaDaLista(ler(nome), base, arquivos).map((url) => `sem internet, ${nome}: ${url}`),
      ),
    ...acharQuebradosNoManifesto(manifesto, base, existe).map((url) => `manifesto: ${url}`),
  ];
  return { versao, paginas, quebrados };
}

function preparar() {
  const lerJson = (nome) => JSON.parse(readFileSync(join(RAIZ, nome), "utf8"));
  const base = lerJson("app.json").expo.experiments.baseUrl;
  const semInternet = lerJson("src/infraestrutura/aparelho/semInternet.json").ligado;
  const { versao, paginas, quebrados } = prepararPasta(join(RAIZ, "dist"), { base, semInternet });
  if (quebrados.length > 0) {
    console.error(`Endereço quebrado na exportação:\n${quebrados.join("\n")}`);
    process.exit(1);
  }
  console.log(`${paginas.length} páginas prontas em ${base}/, versão ${versao}`);
  if (!semInternet)
    console.log("Sem internet desligado: o que os aparelhos guardaram será apagado.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) preparar();
