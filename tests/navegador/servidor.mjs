// Imita o GitHub Pages, com a rede que se quiser: boa, fora, pendurada, lenta, cortada ou parada no meio.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { setTimeout as esperar } from "node:timers/promises";
import { gzipSync } from "node:zlib";

export const BASE = "/prancheta-futsal";
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".ico": "image/vnd.microsoft.icon",
  ".ttf": "font/ttf",
};

export async function subirServidor(porta) {
  let pasta = "";
  let rede = {};
  const conexoes = new Set();
  /** Cada resposta com corpo: endereço e bytes que passaram pela rede. */
  const pedidos = [];

  const servidor = createServer(async (pedido, resposta) => {
    if (rede.pendurada) return;
    if (rede.cortarDepoisDe !== undefined && rede.cortarDepoisDe-- <= 0) {
      return pedido.socket.destroy();
    }
    if (rede.atraso) await esperar(rede.atraso);
    const caminho = decodeURI(pedido.url.split("?")[0]);
    const { status, arquivo, para } = achar(caminho);
    if (para) return resposta.writeHead(301, { location: para }).end();
    const conteudo = readFileSync(join(pasta, arquivo));
    const etag = `"${createHash("md5").update(conteudo).digest("hex")}"`;
    const cabecalho = { "cache-control": "max-age=600", etag };
    if (status === 200 && pedido.headers["if-none-match"] === etag) {
      return resposta.writeHead(304, cabecalho).end();
    }
    const comprime = extname(arquivo) !== ".png";
    const corpo = comprime ? gzipSync(conteudo) : conteudo;
    pedidos.push({ caminho, bytes: corpo.length });
    resposta.writeHead(status, {
      ...cabecalho,
      "content-type": TIPOS[extname(arquivo)] ?? "application/octet-stream",
      ...(comprime && { "content-encoding": "gzip" }),
    });
    if (rede.paraNoMeio?.test(caminho)) {
      return resposta.write(corpo.subarray(0, corpo.length / 2));
    }
    const pedaco = rede.bytesPorDecimo ?? corpo.length;
    for (let i = 0; i < corpo.length; i += pedaco) {
      if (i > 0) await esperar(100);
      resposta.write(corpo.subarray(i, i + pedaco));
    }
    resposta.end();
  });
  servidor.on("connection", (conexao) => {
    conexoes.add(conexao);
    conexao.on("close", () => conexoes.delete(conexao));
  });

  function achar(caminho) {
    if (caminho === BASE) return { para: `${BASE}/` };
    const nome = caminho.slice(BASE.length + 1);
    const dentro = nome.endsWith("/") || nome === "" ? `${nome}index.html` : nome;
    const arquivo = [dentro, `${dentro}.html`].find((este) => ehArquivo(join(pasta, este)));
    if (arquivo) return { status: 200, arquivo };
    if (ehArquivo(join(pasta, nome, "index.html"))) return { para: `${caminho}/` };
    return { status: 404, arquivo: "404.html" };
  }

  const escutar = () => new Promise((pronto) => servidor.listen(porta, "127.0.0.1", pronto));
  const cair = () => {
    if (!servidor.listening) return Promise.resolve();
    const fechou = new Promise((pronto) => servidor.close(pronto));
    conexoes.forEach((conexao) => conexao.destroy());
    return fechou;
  };

  await escutar();
  return {
    endereco: `http://127.0.0.1:${porta}${BASE}`,
    pedidos,
    publicar(outra) {
      pasta = outra;
    },
    /** `{}` é rede boa. `{ fora: true }` recusa a conexão, como um aparelho sem sinal. */
    async mudarRede(nova) {
      rede = nova;
      if (nova.fora) return cair();
      if (!servidor.listening) await escutar();
    },
    parar: cair,
  };
}

function ehArquivo(caminho) {
  return existsSync(caminho) && statSync(caminho).isFile();
}
