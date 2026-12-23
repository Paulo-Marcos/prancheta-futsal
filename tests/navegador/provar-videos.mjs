// Prova no navegador os vídeos por link e a orientação: o botão do início, as folhas, colar, salvar, mandar por
// link, e que nenhum site fica sabendo de nada antes do toque. Fora do portão, porque o Playwright não é
// dependência do projeto. Os sites são falsos: nada sai desta máquina.
//   node tests/navegador/provar-videos.mjs <exportação> [pasta das telas]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { subirServidor } from "./servidor.mjs";

const global = execFileSync("npm", ["root", "-g"], { encoding: "utf8", timeout: 20_000 }).trim();
const { chromium } = createRequire(`${global}/`)("playwright");
const [exportacao, telas] = process.argv.slice(2);

const TAMANHOS = [
  { width: 390, height: 664 },
  { width: 360, height: 560 },
];
const servidor = await subirServidor(4704);
servidor.publicar(exportacao);
const site = servidor.endereco;
const navegador = await chromium.launch();

const FINAL = { url: "https://youtu.be/dQw4w9WgXcQ", nome: "Final do ano passado, 2º tempo" };
const REEL = { url: "https://www.instagram.com/reel/C1a2b3/", nome: "A cobrança, em câmera lenta" };
const CINCO = [
  FINAL,
  REEL,
  { url: "https://youtu.be/tres" },
  { url: "https://vm.tiktok.com/quatro/" },
  { url: "https://drive.google.com/file/d/cinco/view", nome: "Treino de terça" },
];
const TEXTO = "Só corra quando a bola sair do pé do D.\nQuem bloqueia fica parado até ela passar.";

function montar({ passos = 2, ...resto } = {}) {
  const pecas = { F: [10, 17], D: [16, 14], E: [4, 14], P: [10, 5] };
  const todos = [
    { texto: "E conduz.", movimentos: { E: { ate: [4, 10] } }, bola: "E" },
    { texto: "E passa para P.", movimentos: {}, bola: "P" },
  ];
  const desenho = { versao: 1, inicio: { pecas, bola: "E" }, passos: todos.slice(0, passos) };
  const variantes = [{ id: "variante-1", nome: "Principal", quandoUsar: "", desenho }];
  const capa = { passo: 0, canto: [0, 0] };
  return { id: "t", nome: "Escanteio com bloqueio", tipo: "Rotação", capa, variantes, ...resto };
}

async function novoAparelho(tamanho, tatica) {
  const contexto = await navegador.newContext({
    viewport: tamanho,
    locale: "pt-BR",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  contexto.setDefaultTimeout(8000);
  /** Todo pedido que não é ao site do app, de qualquer aba. */
  const fora = [];
  await contexto.route(
    (url) => !url.href.startsWith(new URL(site).origin),
    async (rota) => {
      const pedido = rota.request();
      fora.push({ url: pedido.url(), veioDe: (await pedido.allHeaders()).referer });
      await rota.fulfill({ contentType: "text/html", body: "<title>Site falso</title>" });
    },
  );
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on("pageerror", (erro) => erros.push(erro.message));
  pagina.on("console", (recado) => {
    // O endereço de uma tática da pessoa é um 404 no GitHub Pages, que abre o app assim mesmo.
    const esperado = /Failed to load resource/.test(recado.text());
    if (["error", "warning"].includes(recado.type()) && !esperado) erros.push(recado.text());
  });
  if (tatica) {
    await contexto.addInitScript((texto) => {
      if (!localStorage.getItem("prancheta:tatica:t")) {
        localStorage.setItem("prancheta:tatica:t", texto);
      }
      localStorage.setItem("prancheta:posicao", '"E"');
    }, JSON.stringify(tatica));
  }
  const botao = (nome, exact = true) => pagina.getByRole("button", { name: nome, exact }).last();
  /** Como a pessoa que lê antes de tocar. */
  const tocar = async (nome, exact) => {
    await botao(nome, exact).waitFor();
    await pagina.waitForTimeout(500);
    await botao(nome, exact).click();
  };
  const abrir = async (rota) => {
    await pagina.goto(rota.startsWith("http") ? rota : site + rota);
    await pagina.waitForFunction(() => document.fonts.status === "loaded");
  };
  const guardada = () => pagina.evaluate(() => JSON.parse(localStorage["prancheta:tatica:t"]));
  const emFoco = () =>
    pagina.evaluate(() => {
      const peca = document.activeElement;
      return peca?.getAttribute("aria-label") ?? peca?.innerText ?? null;
    });
  return { contexto, pagina, erros, fora, botao, tocar, abrir, guardada, emFoco };
}

/** Nada rola, nada sai da tela, nome de botão não se corta e todo alvo tem tamanho de dedo. */
async function conferirTela({ pagina }, nome) {
  await pagina.waitForTimeout(450);
  const { width, height } = pagina.viewportSize();
  if (telas) {
    const pasta = join(telas, `${width}x${height}`);
    mkdirSync(pasta, { recursive: true });
    await pagina.screenshot({ path: join(pasta, `${nome}.png`) });
  }
  const problemas = await pagina.evaluate(() => {
    const achados = [];
    const janela = [...document.querySelectorAll('[role="dialog"]')].at(-1);
    for (const peca of document.querySelectorAll("*")) {
      const { overflowY, visibility } = getComputedStyle(peca);
      const sobra = peca.scrollHeight - peca.clientHeight;
      if (/auto|scroll/.test(overflowY) && sobra > 1 && peca.tagName !== "TEXTAREA") {
        achados.push(`rola ${sobra}px`);
      }
      if (!peca.matches("button, [role=button], a[href], input, textarea")) continue;
      if (visibility === "hidden" || (janela && !janela.contains(peca))) continue;
      const caixa = peca.getBoundingClientRect();
      // A tela de trás continua montada, sem tamanho.
      if (caixa.width === 0) continue;
      const quem = peca.getAttribute("aria-label") ?? peca.innerText;
      if (caixa.width < 44 || caixa.height < 44) {
        achados.push(`${quem}: ${caixa.width}x${caixa.height}`);
      }
      if (caixa.right > innerWidth + 1 || caixa.bottom > innerHeight + 1 || caixa.left < -1) {
        achados.push(`${quem} fora da tela`);
      }
      if (!peca.matches("button, [role=button]")) continue;
      for (const texto of peca.querySelectorAll("*")) {
        if (texto.children.length === 0 && texto.scrollWidth > texto.clientWidth + 1) {
          achados.push(`${quem}: nome cortado`);
        }
      }
    }
    const { scrollWidth, scrollHeight } = document.documentElement;
    if (scrollWidth > innerWidth || scrollHeight > innerHeight) achados.push("a página rola");
    return achados;
  });
  assert.deepEqual(problemas, [], nome);
}

const caixaDe = async (peca) => {
  const { x, width } = await peca.boundingBox();
  return { x: Math.round(x * 10) / 10, width: Math.round(width * 10) / 10 };
};

const provas = {};
for (const tamanho of TAMANHOS) {
  const em = (nome) => `${nome}, em ${tamanho.width}x${tamanho.height}`;

  provas[em("início da tática")] = async () => {
    for (const [nome, tatica, rotulo] of [
      [
        "inicio-com-video",
        montar({ videos: [FINAL, REEL], texto: TEXTO }),
        "Ver 2 vídeos e a orientação",
      ],
      ["inicio-com-orientacao", montar({ texto: TEXTO }), "Dicas. Ver a orientação"],
      ["inicio-sem-nada", montar(), "Pôr vídeo ou orientação"],
    ]) {
      const aparelho = await novoAparelho(tamanho, tatica);
      const { pagina, botao, tocar, abrir, erros } = aparelho;
      await abrir("/tatica/t");
      await botao(rotulo).waitFor();
      await conferirTela(aparelho, nome);
      const noInicio = await caixaDe(botao("Primeiro passo"));
      await tocar("Primeiro passo");
      await conferirTela(aparelho, `${nome}-passo-1`);
      assert.deepEqual(await caixaDe(botao("Próximo passo")), noInicio, "o principal se mexeu");
      // Dois toques no mesmo ponto: o primeiro volta ao início, e o segundo cai no botão que nasceu ali.
      await pagina.waitForTimeout(500);
      await botao("Voltar um passo").dblclick();
      await botao(rotulo).waitFor();
      await pagina.waitForTimeout(500);
      assert.equal(await pagina.getByRole("dialog").count(), 0);
      assert.match(pagina.url(), /\/tatica\/t$/);
      assert.deepEqual(erros, []);
    }
  };

  provas[em("a que não é da pessoa e não tem nada continua com o Voltar apagado")] = async () => {
    const aparelho = await novoAparelho(tamanho);
    await aparelho.abrir("/tatica/diagonal");
    await aparelho.botao("Primeiro passo").waitFor();
    assert.equal(await aparelho.botao("Voltar um passo").isDisabled(), true);
    await conferirTela(aparelho, "inicio-de-exemplo");
  };

  provas[em("a folha, e nenhum pedido a outro site antes do toque")] = async () => {
    const tatica = montar({ videos: [FINAL, REEL], texto: TEXTO });
    const aparelho = await novoAparelho(tamanho, tatica);
    const { contexto, pagina, fora, botao, tocar, abrir, erros } = aparelho;
    await abrir("/");
    await pagina.getByText(tatica.nome).last().waitFor();
    await abrir("/tatica/t");
    await tocar("Ver 2 vídeos e a orientação");
    await conferirTela(aparelho, "folha");
    const link = pagina.getByRole("link", { name: /Abre no YouTube/ });
    await link.hover();
    await pagina.waitForTimeout(300);
    assert.deepEqual(fora, [], "falou com outro site antes do toque");
    assert.equal(await link.getAttribute("href"), FINAL.url);
    const abriu = contexto.waitForEvent("page");
    await link.click();
    const aba = await abriu;
    await aba.waitForLoadState();
    assert.equal(aba.url(), FINAL.url);
    assert.equal(await aba.evaluate(() => window.opener), null);
    assert.equal(await aba.evaluate(() => document.referrer), "");
    assert.deepEqual(
      fora.filter(({ url }) => url === FINAL.url),
      [{ url: FINAL.url, veioDe: undefined }],
    );
    assert.match(pagina.url(), /\/tatica\/t$/);
    // O toque duplo que abre a folha não pode abrir também o vídeo que nasce debaixo dele.
    await tocar("Fechar");
    await pagina.waitForTimeout(500);
    const abas = contexto.pages().length;
    await botao("Ver 2 vídeos e a orientação").click();
    await link.click({ noWaitAfter: true });
    await pagina.waitForTimeout(500);
    assert.equal(contexto.pages().length, abas);
    assert.deepEqual(erros, []);
  };

  provas[em("a folha pelo teclado")] = async () => {
    const aparelho = await novoAparelho(tamanho, montar({ videos: [FINAL, REEL], texto: TEXTO }));
    const { pagina, contexto, abrir, botao, emFoco } = aparelho;
    await abrir("/tatica/t");
    await botao("Ver 2 vídeos e a orientação").waitFor();
    await pagina.waitForTimeout(500);
    await botao("Ver 2 vídeos e a orientação").focus();
    await pagina.keyboard.press("Enter");
    await pagina.getByRole("dialog").waitFor();
    await pagina.waitForTimeout(500);
    const dentro = () =>
      pagina.evaluate(() => document.activeElement.closest('[role="dialog"]') !== null);
    const vistos = new Set();
    for (let i = 0; i < 6; i++) {
      await pagina.keyboard.press("Tab");
      assert.equal(await dentro(), true, "o foco saiu da folha");
      vistos.add(await emFoco());
    }
    assert.ok([...vistos].some((nome) => /Abre no Instagram/.test(nome)));
    assert.ok(vistos.has("Mudar vídeos e orientação"));
    await pagina.getByRole("link", { name: /Abre no Instagram/ }).focus();
    await conferirTela(aparelho, "folha-teclado");
    const abriu = contexto.waitForEvent("page");
    await pagina.keyboard.press("Enter");
    assert.equal((await abriu).url(), REEL.url);
    await pagina.bringToFront();
    await pagina.keyboard.press("Escape");
    await pagina.waitForTimeout(300);
    assert.equal(await emFoco(), "Ver 2 vídeos e a orientação");
    // Voltar ao início leva o foco ao principal, e não o larga na página.
    await botao("Primeiro passo").focus();
    await pagina.keyboard.press("Enter");
    await pagina.waitForTimeout(500);
    await botao("Voltar um passo").focus();
    await pagina.keyboard.press("Enter");
    await pagina.waitForTimeout(300);
    assert.equal(await emFoco(), "Primeiro passo");
  };

  provas[em("tática sem passos")] = async () => {
    const aparelho = await novoAparelho(tamanho, montar({ passos: 0, videos: [FINAL] }));
    await aparelho.abrir("/tatica/t");
    await aparelho.pagina.getByText("O vídeo mostra como ela funciona.").waitFor();
    await conferirTela(aparelho, "sem-passos");
    await aparelho.tocar("Ver vídeo");
    await conferirTela(aparelho, "sem-passos-folha");
  };

  provas[em("de “+ Vídeo” a colar a mensagem inteira, salvar e ver")] = async () => {
    const aparelho = await novoAparelho(tamanho, montar());
    const { pagina, tocar, abrir, guardada, emFoco, botao, erros, fora } = aparelho;
    await abrir("/tatica/t");
    await tocar("Pôr vídeo ou orientação");
    const campo = pagina.getByLabel(/^Link do vídeo/);
    await campo.waitFor();
    await pagina.waitForTimeout(500);
    assert.match(pagina.url(), /detalhes\?abrir=videos$/);
    assert.equal(await emFoco(), "Link do vídeo");
    await conferirTela(aparelho, "colar");
    await campo.fill("https://meusite.com/video");
    await tocar("Pôr vídeo");
    await pagina.getByRole("alert").waitFor();
    await conferirTela(aparelho, "colar-erro");
    // Como vem do WhatsApp, com linhas: o campo é de uma só.
    const mensagem = `Olha isso:\n${FINAL.url}?si=Ab1\nTreina hoje!`;
    await pagina.evaluate((texto) => navigator.clipboard.writeText(texto), mensagem);
    await campo.fill("");
    await campo.focus();
    await pagina.keyboard.press("Control+V");
    await pagina.getByLabel("Nome (opcional)").fill(FINAL.nome);
    await pagina.keyboard.press("Enter");
    await botao("Vídeos: 1. Mudar").waitFor();
    assert.equal((await guardada()).videos, undefined, "gravou antes de salvar");
    await conferirTela(aparelho, "detalhes-com-video");
    await tocar("Salvar tática");
    await botao("Ver vídeo").waitFor();
    assert.deepEqual((await guardada()).videos, [FINAL]);
    assert.deepEqual(fora, []);
    assert.deepEqual(erros, []);
  };

  provas[em("Detalhes cabe, a lista cheia também, e sair sem salvar pergunta")] = async () => {
    const aparelho = await novoAparelho(
      tamanho,
      montar({ nome: "Escanteio curto", videos: CINCO, texto: TEXTO }),
    );
    const { pagina, tocar, abrir, botao, emFoco, guardada } = aparelho;
    await abrir("/");
    await pagina.getByRole("link", { name: /Escanteio curto/ }).click();
    await tocar("Ver 5 vídeos e a orientação");
    await tocar("Mudar vídeos e orientação");
    await botao("Vídeos: 5. Mudar").waitFor();
    await conferirTela(aparelho, "detalhes");
    await tocar("Vídeos: 5. Mudar");
    await conferirTela(aparelho, "cheio");
    await tocar("Tirar Vídeo 4");
    await botao("Colar link de vídeo").waitFor();
    assert.equal(await emFoco(), "Colar link de vídeo");
    await conferirTela(aparelho, "lista");
    await tocar("Mudar Vídeo 3");
    await conferirTela(aparelho, "mudar");
    // Voltar fecha uma folha por vez, e depois pergunta.
    await pagina.goBack();
    await botao("Mudar Vídeo 3").waitFor();
    await pagina.goBack();
    await pagina.getByRole("dialog").waitFor({ state: "detached" });
    await pagina.goBack();
    await pagina.getByText(/ainda não foram salvas/).waitFor();
    assert.equal((await guardada()).videos.length, 5);
  };

  provas[em("com o teclado do celular aberto, o campo e o aviso ficam à vista")] = async () => {
    const aparelho = await novoAparelho(tamanho, montar());
    const { pagina, tocar, abrir } = aparelho;
    await abrir("/tatica/t/detalhes?abrir=videos");
    const campo = pagina.getByLabel(/^Link do vídeo/);
    await campo.waitFor();
    // O teclado do Android encolhe a página.
    await pagina.setViewportSize({ width: tamanho.width, height: tamanho.height - 260 });
    await campo.fill("https://meusite.com/video");
    await pagina.waitForTimeout(500);
    await pagina.keyboard.press("Enter");
    await pagina.getByRole("alert").waitFor();
    await pagina.waitForTimeout(400);
    if (telas) {
      await pagina.screenshot({
        path: join(telas, `${tamanho.width}x${tamanho.height}`, "teclado.png"),
      });
    }
    const { y, height } = await campo.boundingBox();
    assert.ok(y >= 0 && y + height <= tamanho.height - 260, "o campo saiu da vista");
    await tocar("Fechar");
  };

  provas[em("mandada por link, quem recebe vê os vídeos antes de guardar e depois")] = async () => {
    const de = await novoAparelho(tamanho, montar({ videos: [FINAL, REEL], texto: TEXTO }));
    await de.abrir("/tatica/t");
    await de.tocar("Opções", false);
    await de.tocar("Compartilhar");
    await de.tocar(/Copiar link|Copiar/, false);
    await de.pagina.waitForTimeout(300);
    const copiado = await de.pagina.evaluate(() => navigator.clipboard.readText());
    const [, codigo] = /#(3\w+)/.exec(copiado);
    const para = await novoAparelho(tamanho);
    await para.abrir(`/recebida#${codigo}`);
    await para.tocar("Só ver");
    await conferirTela(para, "recebida");
    await para.tocar("Ver 2 vídeos e a orientação");
    await conferirTela(para, "recebida-folha");
    assert.equal(await para.botao("Mudar vídeos e orientação").count(), 0);
    await para.tocar("Fechar");
    await para.tocar("Opções", false);
    await para.tocar("Guardar", false);
    await para.pagina.waitForURL(/\/tatica\/[\w-]+$/);
    await para.botao("Ver 2 vídeos e a orientação").waitFor();
    assert.deepEqual([...para.fora, ...de.fora], []);
  };
}

let falhas = 0;
const filtro = process.env.SO ?? "";
for (const [nome, provar] of Object.entries(provas).filter(([nome]) => nome.includes(filtro))) {
  try {
    await provar();
    console.log(`ok   ${nome}`);
  } catch (erro) {
    falhas++;
    console.log(`FALHOU ${nome}\n${erro.stack}`);
    if (telas) await fotografarFalha(falhas);
  }
  await Promise.all(navegador.contexts().map((contexto) => contexto.close()));
}
await navegador.close();
await servidor.parar();
process.exit(falhas > 0 ? 1 : 0);

async function fotografarFalha(numero) {
  const paginas = navegador.contexts().flatMap((contexto) => contexto.pages());
  for (const [i, pagina] of paginas.entries()) {
    await pagina.screenshot({ path: join(telas, `falha-${numero}-${i}.png`) }).catch(() => null);
  }
}
