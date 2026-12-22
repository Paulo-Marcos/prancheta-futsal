// Prova no navegador que o app abre sem internet e que ninguém fica preso na versão antiga.
// Fora do portão, porque o Playwright não é dependência do projeto. Como rodar: ADR 0005.
//   node tests/navegador/provar-sem-internet.mjs <exportação A> <exportação B> [parte do nome]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { subirServidor } from "./servidor.mjs";

const global = execFileSync("npm", ["root", "-g"], { encoding: "utf8", timeout: 20_000 }).trim();
const { chromium } = createRequire(`${global}/`)("playwright");

const [pastaA, pastaB, filtro = ""] = process.argv.slice(2);
const lerVersao = (pasta) => JSON.parse(readFileSync(join(pasta, "versao.json"), "utf8")).versao;
const [A, B] = [lerVersao(pastaA), lerVersao(pastaB)];
assert.notEqual(A, B, "as duas exportações precisam ser diferentes");

/** Some só com o processo: um pedido atrasado ainda pode procurar arquivo aqui. */
const temporaria = mkdtempSync(join(tmpdir(), "prancheta-prova-"));
process.on("exit", () => rmSync(temporaria, { recursive: true, force: true }));

/** Uma variação de uma exportação, como a publicada pela metade ou a de emergência. */
function variar(pasta, nome, mudar) {
  const outra = join(temporaria, nome);
  cpSync(pasta, outra, { recursive: true });
  mudar(outra);
  return outra;
}

/** A versão B como sai com a chave de `semInternet.json` desligada. */
const publicarSaida = () => variar(pastaB, "saida", (pasta) => cpSync(SAIDA, join(pasta, "sw.js")));
const SAIDA = fileURLToPath(new URL("../../scripts/desligar-sem-internet.js", import.meta.url));

/** Numa página que já abriu pelo service worker antigo: outro assumiu o lugar dele. */
const trocouPelaSaida = () => window.trocouDeServiceWorker === true;

const servidor = await subirServidor(4702);
const site = servidor.endereco;
const navegador = await chromium.launch();

/** Um aparelho novo, na versão A e com rede boa. */
async function novoAparelho(opcoes = {}) {
  await servidor.mudarRede({});
  servidor.publicar(pastaA);
  servidor.pedidos.length = 0;
  const contexto = await navegador.newContext({
    viewport: { width: 390, height: 844 },
    locale: "pt-BR",
    permissions: ["clipboard-read", "clipboard-write"],
    ...opcoes,
  });
  contexto.setDefaultTimeout(8000);
  await contexto.addInitScript(() => {
    navigator.serviceWorker?.addEventListener("controllerchange", () => {
      window.trocouDeServiceWorker = true;
    });
  });
  const erros = [];
  contexto.on("weberror", (erro) => erros.push(erro.error().message));
  contexto.on("requestfailed", (pedido) => {
    // O próprio service worker pergunta a versão, e sem rede é natural não ter resposta.
    if (!pedido.serviceWorker()) erros.push(`${pedido.url()} ${pedido.failure().errorText}`);
  });
  return { contexto, erros };
}

/** Abre uma aba, conta quanto levou e diz de que versão são todos os arquivos dela. */
async function abrir(contexto, rota = "/") {
  const pagina = await contexto.newPage();
  const inicio = Date.now();
  await pagina.goto(site + rota, { waitUntil: "commit" });
  const demora = Date.now() - inicio;
  await esperarApp(pagina);
  return { pagina, demora, versao: await versaoDe(pagina) };
}

async function esperarApp(pagina) {
  await pagina.waitForFunction(() => document.querySelector("#root")?.innerText.trim());
  await pagina.waitForLoadState("load");
}

async function versaoDe(pagina) {
  const versoes = await pagina.evaluate(() => {
    const doCodigo = performance
      .getEntriesByType("resource")
      .map(({ name }) => /static\/js\/(\w+)\//.exec(name)?.[1])
      .filter(Boolean);
    return [...new Set(doCodigo)];
  });
  assert.equal(versoes.length, 1, `arquivos de versões diferentes na mesma página: ${versoes}`);
  return versoes[0];
}

/** O `waitForFunction` não espera promessa: aqui se pergunta de novo até dar verdadeiro. */
async function insistir(pagina, pergunta, argumento, prazo = 8000) {
  const fim = Date.now() + prazo;
  while (!(await pagina.evaluate(pergunta, argumento))) {
    if (Date.now() > fim) throw new Error(`passou do prazo: ${pergunta}`);
    await pagina.waitForTimeout(100);
  }
}

/** Espera a versão estar guardada por inteiro. */
async function esperarGuardar(pagina, versao) {
  await insistir(
    pagina,
    async ([lista, esperada]) => {
      const guardada = (await caches.has("prancheta:estado")) && (await caches.match(lista));
      return guardada && (await guardada.json()).versao === esperada;
    },
    [`${site}/versao.json`, versao],
    40_000,
  );
}

const listarCaches = (pagina) => pagina.evaluate(() => caches.keys());

/** Sem isto o navegador ainda acharia tudo no cache comum, que dura dez minutos. */
async function esquecerCacheComum(contexto, pagina) {
  await (await contexto.newCDPSession(pagina)).send("Network.clearBrowserCache");
}

async function visitar(contexto) {
  const { pagina, versao } = await abrir(contexto);
  assert.equal(versao, A);
  await esperarGuardar(pagina, A);
  await esquecerCacheComum(contexto, pagina);
  return pagina;
}

/** Quatro variantes, oito passos cada, todo texto cheio e diferente: o maior link que o app gera. */
function criarTaticaGrande() {
  let semente = 7;
  const sortear = (ate) => (semente = (semente * 16_807) % 2_147_483_647) % ate;
  const palavra = () =>
    Array.from({ length: 6 }, () => "abcdefghilmnoprstuvz"[sortear(20)]).join("");
  const texto = () => Array.from({ length: 16 }, palavra).join(" ");
  const ponto = () => [1 + sortear(1800) / 100, 1 + sortear(1800) / 100];
  const criarPassos = () =>
    Array.from({ length: 8 }, (_, n) => ({
      texto: texto(),
      movimentos: { D: { ate: ponto() }, E: { ate: ponto() }, P: { ate: ponto() } },
      bola: n % 2 ? "D" : "E",
    }));
  const pecas = { G: [10, 20], F: [10, 17], D: [17, 13], E: [3, 13], P: [10, 6] };
  return {
    id: "mbq1x2y3-a1b2c3",
    nome: "Tática grande",
    tipo: "Saída de pressão",
    sistema: "3-1",
    texto: texto(),
    capa: { passo: 1, canto: [0, 0] },
    variantes: [1, 2, 3, 4].map((n) => ({
      id: `variante-${n}`,
      nome: `Variante ${n}`,
      quandoUsar: texto(),
      desenho: { versao: 1, inicio: { pecas, bola: "F" }, passos: criarPassos() },
    })),
  };
}

const TREINO = {
  versao: 1,
  id: "mbq1x2y3-d4e5f6",
  foco: "Saída de pressão",
  dia: "2027-01-12",
  comeca: "20:00",
  termina: "21:30",
  local: "Ginásio do bairro",
  roteiro: [
    { id: "i1", tipo: "atividade", minutos: 15, nome: "Aquecimento" },
    {
      id: "i2",
      tipo: "tatica",
      minutos: 25,
      tatica: { id: "diagonal", nome: "Diagonal" },
      variante: { id: "nas-costas", nome: "Nas costas" },
    },
  ],
};

/** Põe um treino no aparelho e devolve o texto exato, para conferir se alguém mexeu nele. */
async function guardarTreino(pagina) {
  const guardado = [`prancheta:treino:${TREINO.id}`, JSON.stringify(TREINO)];
  await pagina.evaluate(([chave, valor]) => localStorage.setItem(chave, valor), guardado);
  return async (outra) =>
    assert.equal(
      await outra.evaluate((chave) => localStorage.getItem(chave), guardado[0]),
      guardado[1],
    );
}

const casos = {
  async "sem rede, toda tela abre e recarrega, com fonte e desenho"() {
    const { contexto, erros } = await novoAparelho();
    const primeira = await visitar(contexto);
    const grande = criarTaticaGrande();
    await primeira.evaluate(
      ([chave, valor]) => localStorage.setItem(chave, valor),
      [`prancheta:tatica:${grande.id}`, JSON.stringify(grande)],
    );
    await primeira.evaluate(() => localStorage.setItem("prancheta:posicao", "P"));
    const conferirTreino = await guardarTreino(primeira);
    await servidor.mudarRede({ fora: true });

    const telas = {
      "/": "Diagonal",
      "/?origem=icone": "Diagonal",
      "/tatica/diagonal": "Quando usar",
      "/instalar": "tela inicial",
      "/criar": "Começar de",
      "/criar/": "Começar de",
      "/criar/copiar": "Copiar tática pronta",
      "/criar/quadra": "",
      "/recebida": "link",
      [`/tatica/${grande.id}`]: "Tática grande",
      [`/tatica/${grande.id}/editar`]: "Tática grande",
      [`/tatica/${grande.id}/detalhes`]: "Detalhes",
      "/treinos": "Treinos",
      "/treinos/novo?dia=2027-01-12": "",
      [`/treinos/${TREINO.id}`]: "Ginásio do bairro",
      [`/treinos/${TREINO.id}/editar`]: "",
      "/tatica/nao-tenho": "",
      "/endereco/que/nao/existe": "",
      "/constructor": "",
      "/100%25": "",
    };
    for (const [rota, texto] of Object.entries(telas)) {
      const { pagina, versao } = await abrir(contexto, rota);
      for (const vez of ["aberta", "recarregada"]) {
        await pagina.getByText(texto).first().waitFor({ state: "attached" });
        const pesos = await pagina.evaluate(async () => {
          await document.fonts.ready;
          return [...document.fonts].filter(({ status }) => status === "loaded").length;
        });
        assert.equal(pesos, 5, `${rota} ${vez}: ${pesos} pesos da fonte`);
        assert.equal(versao, A);
        if (vez === "aberta") {
          await pagina.reload();
          await esperarApp(pagina);
        }
      }
      if (rota === "/tatica/diagonal") {
        assert.ok((await pagina.locator("svg").count()) > 5, "quadra, peças, bola e ícones");
        await pagina.getByRole("button", { name: "Ver o primeiro passo" }).click();
        await pagina.getByRole("button", { name: /^Treinar/ }).click();
        await pagina.getByText("Para onde você vai?").waitFor();
      }
      await pagina.close();
    }
    await conferirTreino(primeira);
    assert.deepEqual(erros, []);
  },

  async "sem rede, cria, edita e guarda a tática recebida por um link longo"() {
    const { contexto, erros } = await novoAparelho();
    const primeira = await visitar(contexto);
    const grande = criarTaticaGrande();
    await primeira.evaluate(
      ([chave, valor]) => localStorage.setItem(chave, valor),
      [`prancheta:tatica:${grande.id}`, JSON.stringify(grande)],
    );
    await servidor.mudarRede({ fora: true });

    const { pagina } = await abrir(contexto, `/tatica/${grande.id}`);
    await pagina
      .getByRole("button", { name: /Abrir opções/ })
      .first()
      .click();
    await pagina
      .getByRole("button", { name: /Compartilhar/ })
      .first()
      .click();
    await pagina
      .getByRole("button", { name: /Copiar/ })
      .first()
      .click();
    const link = await pagina.evaluate(() => navigator.clipboard.readText());
    const endereco = link.slice(link.indexOf("http"));
    assert.ok(endereco.length > 3000, `link de ${endereco.length} letras`);
    await pagina.evaluate(
      (chave) => localStorage.removeItem(chave),
      `prancheta:tatica:${grande.id}`,
    );

    const recebida = await abrir(contexto, endereco.slice(site.length));
    await recebida.pagina.getByText("Recebida por link").waitFor();
    await recebida.pagina.reload();
    await recebida.pagina.getByRole("button", { name: "Guardar", exact: true }).click();
    await recebida.pagina.waitForURL(/\/tatica\//);
    await recebida.pagina.reload();
    await recebida.pagina.getByText("Tática grande").first().waitFor();

    await recebida.pagina.goto(`${recebida.pagina.url()}/detalhes`);
    await recebida.pagina.getByLabel("Nome", { exact: true }).fill("Editada sem rede");
    await recebida.pagina.getByRole("button", { name: "Salvar tática" }).click();
    await recebida.pagina.waitForURL(/\/tatica\/[\w-]+$/);

    const nova = (await abrir(contexto, "/criar/copiar")).pagina;
    await nova
      .getByRole("button", { name: /Diagonal/ })
      .or(nova.getByText("Diagonal"))
      .first()
      .click();
    await nova.waitForURL(/\/criar\/quadra/);
    await nova.getByRole("button", { name: "Concluir" }).click();
    await nova.waitForURL(/\/tatica\//);
    await nova.goto(`${site}/`);
    await nova.getByText("Editada sem rede").first().waitFor();
    const guardadas = await nova.evaluate(
      () =>
        Object.keys(localStorage).filter((chave) => chave.startsWith("prancheta:tatica:")).length,
    );
    assert.equal(guardadas, 2);
    assert.deepEqual(erros, []);
    return `link de ${endereco.length} letras`;
  },

  async "na primeira visita, perder a rede com o app aberto não quebra a tela seguinte"() {
    const { contexto, erros } = await novoAparelho();
    const pagina = await visitar(contexto);
    await servidor.mudarRede({ fora: true });
    await pagina.getByText("Diagonal").first().click();
    await pagina.getByText("Quando usar").first().waitFor();
    assert.deepEqual(erros, []);
  },

  async "com rede boa, a primeira abertura depois da entrega já é a versão nova"() {
    const { contexto } = await novoAparelho();
    await (await visitar(contexto)).close();
    servidor.publicar(pastaB);
    servidor.pedidos.length = 0;
    const { pagina, versao, demora } = await abrir(contexto);
    assert.equal(versao, B);
    const bytes = servidor.pedidos.reduce((soma, pedido) => soma + pedido.bytes, 0);
    await servidor.mudarRede({ fora: true });
    assert.equal((await abrir(contexto, "/criar/copiar")).versao, B);
    await pagina.close();
    return `${demora} ms, ${bytes} bytes da troca`;
  },

  async "a versão velha sai quando não há mais página dela aberta"() {
    const { contexto } = await novoAparelho();
    const velha = await visitar(contexto);
    servidor.publicar(pastaB);
    const nova = (await abrir(contexto)).pagina;
    assert.deepEqual(
      (await listarCaches(nova)).sort(),
      [`prancheta:${A}`, `prancheta:${B}`, "prancheta:estado"].sort(),
    );
    await velha.close();
    await nova.close();
    const { pagina } = await abrir(contexto);
    await insistir(pagina, async () => (await caches.keys()).length === 2);
    assert.deepEqual(
      (await listarCaches(pagina)).sort(),
      [`prancheta:${B}`, "prancheta:estado"].sort(),
    );
  },

  async "duas abas: a antiga segue inteira na versão dela, sem recarregar sozinha"() {
    const { contexto, erros } = await novoAparelho();
    await (await visitar(contexto)).close();
    const antiga = (await abrir(contexto, "/criar")).pagina;
    await antiga.getByLabel("Nome", { exact: true }).fill("Edição em curso");
    let recarregou = false;
    antiga.on("load", () => (recarregou = true));
    servidor.publicar(pastaB);
    assert.equal((await abrir(contexto)).versao, B);
    await antiga.waitForTimeout(1500);
    assert.equal(recarregou, false);
    // A tela da quadra ainda não tinha sido buscada, e no site ela já não existe.
    await antiga.getByRole("radio", { name: "3-1", exact: true }).click();
    await antiga.getByRole("button", { name: "Abrir a quadra" }).click();
    await antiga.getByText("Monte a posição inicial").waitFor();
    assert.equal(await versaoDe(antiga), A);
    assert.deepEqual(erros, []);
    await antiga.goto(`${site}/`);
    await esperarApp(antiga);
    assert.equal(await versaoDe(antiga), B);
  },

  async "atualização interrompida: abre a antiga inteira e depois continua de onde parou"() {
    const { contexto } = await novoAparelho();
    await (await visitar(contexto)).close();
    servidor.publicar(pastaB);
    servidor.pedidos.length = 0;
    await servidor.mudarRede({ cortarDepoisDe: 6 });
    const { pagina, versao } = await abrir(contexto, "/tatica/diagonal");
    assert.equal(versao, A);
    await servidor.mudarRede({ fora: true });
    assert.equal((await abrir(contexto)).versao, A);
    await pagina.close();
    const chegaram = servidor.pedidos.filter(({ caminho }) => !caminho.endsWith("versao.json"));
    await servidor.mudarRede({});
    servidor.pedidos.length = 0;
    assert.equal((await abrir(contexto)).versao, B);
    const repetidos = servidor.pedidos.filter(({ caminho }) =>
      chegaram.some((antes) => antes.caminho === caminho),
    );
    // Só pode repetir o que estava no ar na hora do corte.
    assert.ok(repetidos.length < chegaram.length, `${repetidos.length} de ${chegaram.length}`);
    return `${chegaram.length} chegaram antes do corte, ${repetidos.length} repetidos depois`;
  },

  async "primeira visita interrompida: não quebra, e a seguinte termina de guardar"() {
    const { contexto } = await novoAparelho();
    await servidor.mudarRede({ cortarDepoisDe: 25 });
    const { pagina } = await abrir(contexto);
    await pagina.waitForTimeout(1500);
    assert.equal(await pagina.evaluate(() => caches.has("prancheta:estado")), true);
    await pagina.close();
    await servidor.mudarRede({});
    const segunda = (await abrir(contexto)).pagina;
    await esperarGuardar(segunda, A);
    await servidor.mudarRede({ fora: true });
    assert.equal((await abrir(contexto, "/criar")).versao, A);
  },

  async "rede pendurada, que conecta e não responde, não segura a abertura"() {
    const { contexto } = await novoAparelho();
    await (await visitar(contexto)).close();
    await servidor.mudarRede({ pendurada: true });
    const { demora, versao } = await abrir(contexto);
    assert.equal(versao, A);
    assert.ok(demora < 2500, `${demora} ms`);
    return `${demora} ms`;
  },

  async "rede lenta com versão nova: abre a antiga no prazo e a nova na seguinte"() {
    const { contexto } = await novoAparelho();
    await (await visitar(contexto)).close();
    servidor.publicar(pastaB);
    // Perto de um 3G ruim: 400 ms de resposta e uns 50 KB por segundo em cada pedido.
    await servidor.mudarRede({ atraso: 400, bytesPorDecimo: 5000 });
    const primeira = await abrir(contexto);
    assert.equal(primeira.versao, A);
    assert.ok(primeira.demora < 5000, `${primeira.demora} ms`);
    await esperarGuardar(primeira.pagina, B);
    assert.equal(await versaoDe(primeira.pagina), A);
    const segunda = await abrir(contexto);
    assert.equal(segunda.versao, B);
    return `${primeira.demora} ms e ${segunda.demora} ms`;
  },

  async "entrega desfeita: voltar para a versão anterior também chega"() {
    const { contexto } = await novoAparelho();
    await (await visitar(contexto)).close();
    servidor.publicar(pastaB);
    await (await abrir(contexto)).pagina.close();
    servidor.publicar(pastaA);
    assert.equal((await abrir(contexto)).versao, A);
  },

  async "aparelho sem espaço: a versão nova vem do site, sem erro"() {
    const { contexto, erros } = await novoAparelho();
    const pagina = await visitar(contexto);
    const cdp = await contexto.newCDPSession(pagina);
    await cdp.send("Storage.overrideQuotaForOrigin", {
      origin: new URL(site).origin,
      quotaSize: 1000,
    });
    servidor.publicar(pastaB);
    const outra = await abrir(contexto, "/criar");
    assert.equal(outra.versao, B);
    assert.deepEqual(erros, []);
    await servidor.mudarRede({ fora: true });
    assert.equal((await abrir(contexto)).versao, A);
    return `${outra.demora} ms`;
  },

  async "sem espaço já na primeira visita, ou sem suporte: o app abre como sempre"() {
    const semSuporte = await novoAparelho({ serviceWorkers: "block" });
    const { pagina } = await abrir(semSuporte.contexto);
    await pagina.waitForTimeout(500);
    assert.deepEqual(semSuporte.erros, []);

    const { contexto, erros } = await novoAparelho();
    const vazia = await contexto.newPage();
    const cdp = await contexto.newCDPSession(vazia);
    const quota = { origin: new URL(site).origin, quotaSize: 1000 };
    await cdp.send("Storage.overrideQuotaForOrigin", quota);
    await (await abrir(contexto)).pagina.waitForTimeout(1500);
    servidor.publicar(pastaB);
    assert.equal((await abrir(contexto, "/criar")).versao, B);
    assert.deepEqual(erros, []);
  },

  async "não mexe em cache nem em página de outro site do domínio, nem nas táticas e nos treinos"() {
    const { contexto } = await novoAparelho();
    const pagina = await visitar(contexto);
    await pagina.evaluate(async () => {
      await (await caches.open("outro-site")).put("/outro/a", new Response("a"));
      localStorage.setItem("prancheta:tatica:x", "guardada");
    });
    const conferirTreino = await guardarTreino(pagina);
    await pagina.close();
    servidor.publicar(pastaB);
    const nova = (await abrir(contexto)).pagina;
    assert.ok((await listarCaches(nova)).includes("outro-site"));
    assert.equal(await nova.evaluate(() => localStorage.getItem("prancheta:tatica:x")), "guardada");
    await conferirTreino(nova);
    const escopos = await nova.evaluate(async () =>
      (await navigator.serviceWorker.getRegistrations()).map(({ scope }) => scope),
    );
    assert.deepEqual(escopos, [`${site}/`]);
  },

  async "saída: um service worker com defeito some na segunda abertura"() {
    const defeituosa = variar(pastaA, "defeito", (pasta) =>
      writeFileSync(
        join(pasta, "sw.js"),
        `self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
         self.addEventListener("fetch", (e) => {
           if (e.request.mode === "navigate") e.respondWith(new Response("com defeito"));
         });`,
      ),
    );
    const { contexto } = await novoAparelho();
    servidor.publicar(defeituosa);
    const pagina = (await abrir(contexto)).pagina;
    await insistir(pagina, () => navigator.serviceWorker.controller !== null);
    await pagina.evaluate(() => caches.open("prancheta:velho"));
    await pagina.goto(`${site}/`);
    assert.equal(await pagina.evaluate(() => document.body.innerText), "com defeito");
    await pagina.close();

    servidor.publicar(publicarSaida());
    const primeira = await contexto.newPage();
    await primeira.goto(`${site}/`);
    await insistir(primeira, trocouPelaSaida);
    // A partir daqui vale o de sempre: o navegador pode mostrar a cópia dele por dez minutos.
    await esquecerCacheComum(contexto, primeira);
    await primeira.close();
    const segunda = await abrir(contexto);
    assert.equal(segunda.versao, B);
    await insistir(segunda.pagina, async () => (await caches.keys()).length === 0);
  },

  async "saída com edição em curso: a página antiga chega ao fim, e só depois tudo é apagado"() {
    const { contexto, erros } = await novoAparelho();
    await (await visitar(contexto)).close();
    servidor.publicar(publicarSaida());
    // Lenta para trocar: a primeira abertura ainda é a versão antiga.
    await servidor.mudarRede({ atraso: 400, bytesPorDecimo: 5000 });
    const antiga = await abrir(contexto, "/criar");
    assert.equal(antiga.versao, A);
    await insistir(antiga.pagina, trocouPelaSaida, undefined, 20_000);
    await servidor.mudarRede({});
    await esquecerCacheComum(contexto, antiga.pagina);
    await antiga.pagina.getByLabel("Nome", { exact: true }).fill("Edição em curso");
    await antiga.pagina.getByRole("radio", { name: "3-1", exact: true }).click();
    await antiga.pagina.getByRole("button", { name: "Abrir a quadra" }).click();
    await antiga.pagina.getByText("Monte a posição inicial").waitFor();
    assert.equal(await versaoDe(antiga.pagina), A);
    assert.deepEqual(erros, []);
    await antiga.pagina.close();
    const nova = await abrir(contexto);
    assert.equal(nova.versao, B);
    await insistir(nova.pagina, async () => (await caches.keys()).length === 0);
  },

  async "a lista volta à versão antiga com a nova baixando: continua abrindo sem rede"() {
    const { contexto } = await novoAparelho();
    await (await visitar(contexto)).close();
    servidor.publicar(pastaB);
    await servidor.mudarRede({ atraso: 400, bytesPorDecimo: 5000 });
    const primeira = await abrir(contexto);
    assert.equal(primeira.versao, A);
    await primeira.pagina.close();
    // Uma parte da rede do site ainda responde a lista de antes, e o resto já é da nova.
    const lista = readFileSync(join(pastaA, "versao.json"));
    servidor.publicar(
      variar(pastaB, "lista-velha", (p) => writeFileSync(join(p, "versao.json"), lista)),
    );
    const segunda = await abrir(contexto);
    assert.equal(segunda.versao, A);
    await segunda.pagina.waitForTimeout(8000);
    await esquecerCacheComum(contexto, segunda.pagina);
    await segunda.pagina.close();
    await servidor.mudarRede({ fora: true });
    assert.equal((await abrir(contexto)).versao, A);
    await servidor.mudarRede({});
    servidor.publicar(pastaB);
    assert.equal((await abrir(contexto)).versao, B);
  },

  async "arquivo que para no meio não prende a pessoa na versão antiga"() {
    // O prazo de verdade é de um minuto sem receber nada; aqui, três segundos.
    const apressar = (pasta) => {
      const codigo = readFileSync(join(pasta, "sw.js"), "utf8");
      assert.ok(codigo.includes("PRAZO_SEM_AVANCO = 60_000"));
      writeFileSync(join(pasta, "sw.js"), codigo.replace("AVANCO = 60_000", "AVANCO = 3_000"));
    };
    const { contexto } = await novoAparelho();
    servidor.publicar(variar(pastaA, "a-apressada", apressar));
    await (await visitar(contexto)).close();
    servidor.publicar(variar(pastaB, "b-apressada", apressar));
    await servidor.mudarRede({ paraNoMeio: /entry-/ });
    const presa = await abrir(contexto);
    assert.equal(presa.versao, A);
    await presa.pagina.waitForTimeout(500);
    await servidor.mudarRede({});
    servidor.pedidos.length = 0;
    assert.equal((await abrir(contexto)).versao, B);
    const baixados = servidor.pedidos.filter(({ caminho }) => !caminho.endsWith("versao.json"));
    assert.equal(baixados.length, 1, "só o que faltava");
    return `${presa.demora} ms na presa`;
  },

  async "publicação pela metade, sem o código da nova: abre a antiga"() {
    const { contexto } = await novoAparelho();
    await (await visitar(contexto)).close();
    servidor.publicar(
      variar(pastaB, "metade", (pasta) =>
        rmSync(join(pasta, "_expo/static/js", B), { recursive: true }),
      ),
    );
    assert.equal((await abrir(contexto)).versao, A);
    servidor.publicar(pastaB);
    assert.equal((await abrir(contexto)).versao, B);
  },

  async "se a lista de versão sumir do site, ninguém fica preso na antiga"() {
    const semLista = variar(pastaB, "sem-lista", (pasta) => {
      rmSync(join(pasta, "versao.json"));
      rmSync(join(pasta, "sw.js"));
    });
    const { contexto } = await novoAparelho();
    await (await visitar(contexto)).close();
    servidor.publicar(semLista);
    assert.equal((await abrir(contexto)).versao, B);
    assert.equal((await abrir(contexto, "/criar")).versao, B);
  },

  async "service worker novo: assume com a página antiga aberta, e as duas seguem inteiras"() {
    const comOutro = variar(pastaB, "outro", (pasta) => {
      const codigo = readFileSync(join(pastaB, "sw.js"), "utf8");
      const resposta = `self.addEventListener("message", (e) => e.source.postMessage("outro"));`;
      writeFileSync(join(pasta, "sw.js"), `${codigo}\n${resposta}`);
    });
    const { contexto, erros } = await novoAparelho();
    await (await visitar(contexto)).close();
    const antiga = (await abrir(contexto, "/criar")).pagina;
    servidor.publicar(comOutro);
    assert.equal((await abrir(contexto)).versao, B);
    await insistir(antiga, async () => {
      const resposta = new Promise((responder) => {
        const { serviceWorker } = navigator;
        serviceWorker.addEventListener("message", () => responder(true), { once: true });
        serviceWorker.startMessages();
        serviceWorker.controller.postMessage("quem é?");
      });
      return Promise.race([resposta, new Promise((r) => setTimeout(r, 300, false))]);
    });
    await servidor.mudarRede({ fora: true });
    await antiga.getByLabel("Nome", { exact: true }).fill("Segue aberta");
    await antiga.getByRole("radio", { name: "3-1", exact: true }).click();
    await antiga.getByRole("button", { name: "Abrir a quadra" }).click();
    await antiga.getByText("Monte a posição inicial").waitFor();
    assert.equal(await versaoDe(antiga), A);
    assert.equal((await abrir(contexto, "/criar/copiar")).versao, B);
    assert.deepEqual(erros, []);
  },

  async "peso da primeira visita"() {
    const { contexto } = await novoAparelho();
    const somar = () => servidor.pedidos.reduce((soma, pedido) => soma + pedido.bytes, 0);
    const pagina = await contexto.newPage();
    await pagina.goto(site + "/", { waitUntil: "load" });
    const ateAbrir = somar();
    await esperarGuardar(pagina, A);
    const repetidos =
      servidor.pedidos.length - new Set(servidor.pedidos.map((p) => p.caminho)).size;
    return `${ateAbrir} bytes até abrir, ${somar()} com tudo guardado, ${repetidos} repetidos`;
  },
};

let falhas = 0;
for (const [nome, provar] of Object.entries(casos)) {
  if (!nome.includes(filtro)) continue;
  try {
    const medida = await provar();
    console.log(`ok     ${nome}${medida ? ` (${medida})` : ""}`);
  } catch (erro) {
    falhas++;
    console.log(`FALHOU ${nome}\n${erro.stack}`);
  } finally {
    await Promise.all(navegador.contexts().map((contexto) => contexto.close()));
  }
}
await navegador.close();
await servidor.parar();
process.exitCode = falhas ? 1 : 0;
