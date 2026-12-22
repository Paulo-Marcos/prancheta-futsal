// Deixa a exportação pronta para o GitHub Pages e reprova link que sairia quebrado.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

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

function estaNoSite(url, base, existe) {
  const [caminho] = decodeURI(url).split(/[?#]/);
  if (caminho !== base && !caminho.startsWith(`${base}/`)) return false;
  const dentro = caminho.slice(base.length).replace(/\/$/, "");
  return [dentro, `${dentro}.html`, `${dentro}/index.html`].some((nome) => nome && existe(nome));
}

function preparar() {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
  const dist = join(raiz, "dist");
  const ler = (nome) => readFileSync(join(dist, nome), "utf8");
  const existe = (caminho) => existsSync(join(dist, caminho));
  const base = JSON.parse(readFileSync(join(raiz, "app.json"), "utf8")).expo.experiments.baseUrl;

  writeFileSync(join(dist, "404.html"), esvaziarCasca(ler("+not-found.html")));

  const paginas = readdirSync(dist, { recursive: true }).filter((nome) => nome.endsWith(".html"));
  const manifesto = JSON.parse(ler("manifest.webmanifest"));
  const quebrados = [
    ...paginas.flatMap((pagina) =>
      acharQuebrados(ler(pagina), base, existe).map((url) => `${pagina}: ${url}`),
    ),
    ...acharQuebradosNoManifesto(manifesto, base, existe).map((url) => `manifesto: ${url}`),
  ];
  if (quebrados.length > 0) {
    console.error(`Endereço quebrado na exportação:\n${quebrados.join("\n")}`);
    process.exit(1);
  }
  console.log(`${paginas.length} páginas prontas em ${base}/`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) preparar();
