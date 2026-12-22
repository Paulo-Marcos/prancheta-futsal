// Deixa a exportação pronta para o GitHub Pages e reprova link que sairia quebrado.
import { copyFileSync, existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Endereços que a página carrega e que não existem na pasta exportada. */
export function acharQuebrados(html, base, existe) {
  const enderecos = [...html.matchAll(/\s(?:href|src)="(\/[^"]*)"/g)].map(([, url]) => url);
  return enderecos.filter((url) => {
    const [caminho] = decodeURI(url).split(/[?#]/);
    if (caminho !== base && !caminho.startsWith(`${base}/`)) return true;
    const dentro = caminho.slice(base.length).replace(/\/$/, "");
    return ![dentro, `${dentro}.html`, `${dentro}/index.html`].some((nome) => nome && existe(nome));
  });
}

function preparar() {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
  const dist = join(raiz, "dist");
  const base = JSON.parse(readFileSync(join(raiz, "app.json"), "utf8")).expo.experiments.baseUrl;

  // O Pages mostra 404.html para rota que não virou arquivo, como a de uma tática criada
  // no aparelho. É a mesma casca, e o app abre a rota certa a partir do endereço.
  copyFileSync(join(dist, "+not-found.html"), join(dist, "404.html"));

  const existe = (caminho) => existsSync(join(dist, caminho));
  const paginas = readdirSync(dist, { recursive: true }).filter((nome) => nome.endsWith(".html"));
  const quebrados = paginas.flatMap((pagina) =>
    acharQuebrados(readFileSync(join(dist, pagina), "utf8"), base, existe).map(
      (url) => `${pagina}: ${url}`,
    ),
  );
  const { icons } = JSON.parse(readFileSync(join(dist, "manifest.webmanifest"), "utf8"));
  quebrados.push(
    ...icons.filter(({ src }) => !existe(src)).map(({ src }) => `manifest.webmanifest: ${src}`),
  );
  if (quebrados.length > 0) {
    console.error(`Endereço quebrado na exportação:\n${quebrados.join("\n")}`);
    process.exit(1);
  }
  console.log(`${paginas.length} páginas prontas em ${base}/`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) preparar();
