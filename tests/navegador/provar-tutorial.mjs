// Prova no navegador o tutorial "Como usar": o cartão da lista, as três partes por toque e por teclado em cada
// posição, sair e continuar, e guardar o passo. Fora do portão, porque o Playwright não é dependência do projeto.
//   node tests/navegador/provar-tutorial.mjs <exportação sem a equipe> <com a equipe> [pasta das telas]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { subirServicoFalso } from "./servicoFalso.mjs";
import { subirServidor } from "./servidor.mjs";

const global = execFileSync("npm", ["root", "-g"], { encoding: "utf8", timeout: 20_000 }).trim();
const { chromium } = createRequire(`${global}/`)("playwright");
const [semEquipe, comEquipe, telas] = process.argv.slice(2);

const TAMANHOS = [
  { width: 390, height: 664 },
  { width: 360, height: 560 },
];
const servidor = await subirServidor(4705);
const site = servidor.endereco;
const servico = await subirServicoFalso(4811, site);
const navegador = await chromium.launch();

const NOVO = "Novo por aqui?";
const CONTINUE = "Continue de onde parou";
const INSTALAR = "Deixe na tela inicial";
const NOMES = { F: "Fixo", D: "Ala direita", E: "Ala esquerda", P: "Pivô" };
const INICIO = { F: [10, 17.5], D: [16.5, 14], E: [3.5, 14], P: [10, 5.5] };
/** Onde cada posição termina cada passo da tática do tutorial. */
const CAMINHOS = {
  F: [[13, 15.4], null, null],
  D: [[17.2, 7], null, null],
  E: [[6.6, 10.4], null, [8.4, 6.4]],
  P: [[5.2, 4.4], null, null],
};
/** Aonde cada uma leva a peça ao criar, longe das outras. */
const LEVA = { F: [13, 15.5], D: [17, 10], E: [6.5, 10.5], P: [5.5, 5] };

const lugarDeD = (posicao) => (posicao === "D" ? LEVA.D : INICIO.D);

async function novoAparelho(tamanho, { guardado = {}, doServico = false, ...opcoes } = {}) {
  const contexto = await navegador.newContext({
    viewport: tamanho,
    locale: "pt-BR",
    hasTouch: true,
    ...opcoes,
  });
  contexto.setDefaultTimeout(8000);
  const fora = [];
  await contexto.route(
    (url) =>
      !url.href.startsWith(new URL(site).origin) &&
      !(doServico && url.href.startsWith("http://127.0.0.1:4811")),
    (rota) => {
      fora.push(rota.request().url());
      return rota.abort();
    },
  );
  await contexto.addInitScript((dados) => {
    if (sessionStorage.getItem("semeado")) return;
    sessionStorage.setItem("semeado", "sim");
    Object.assign(localStorage, dados);
  }, guardado);
  // Quanto cada coisa se mexeu sozinha, sem gesto nenhum: a conta do próprio navegador.
  await contexto.addInitScript(() => {
    window.saltos = [];
    new PerformanceObserver((lista) => {
      for (const { value, sources } of lista.getEntries()) {
        window.saltos.push({ value, quem: sources.map(({ node }) => node?.innerText ?? "") });
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on("pageerror", (erro) => erros.push(erro.message));
  pagina.on("console", (recado) => {
    // O endereço de uma tática da pessoa é um 404 no GitHub Pages, que abre o app assim mesmo.
    const esperado = /Failed to load resource/.test(recado.text());
    if (["error", "warning"].includes(recado.type()) && !esperado) erros.push(recado.text());
  });

  const botao = (nome, exact = true) =>
    pagina.getByRole("button", { name: nome, exact }).filter({ visible: true }).last();
  const chave = (nome) => pagina.getByRole("switch", { name: nome }).filter({ visible: true });
  const ver = (texto) => pagina.getByText(texto).filter({ visible: true }).last().waitFor();
  /** Como a pessoa que lê antes de tocar. */
  const tocar = async (nome, exact) => {
    await botao(nome, exact).waitFor();
    await pagina.waitForTimeout(450);
    await botao(nome, exact).tap();
  };
  const abrir = async (rota) => {
    await pagina.goto(site + rota);
    await pagina.waitForFunction(() => document.fonts.status === "loaded");
  };
  const lerGuardado = () => pagina.evaluate(() => ({ ...localStorage }));
  const minhas = async () =>
    Object.entries(await lerGuardado())
      .filter(([chave]) => chave.startsWith("prancheta:tatica:"))
      .map(([, valor]) => JSON.parse(valor));
  const emFoco = () =>
    pagina.evaluate(() => {
      const peca = document.activeElement;
      return peca?.getAttribute("aria-label") ?? peca?.innerText ?? null;
    });
  /** Espera: a peça só nasce depois de a quadra ser medida, e o foco chega com ela. */
  const conferirFoco = async (esperado) => {
    const chegou = (foco) => (esperado instanceof RegExp ? esperado.test(foco) : foco === esperado);
    const limite = Date.now() + 5000;
    let foco = await emFoco();
    while (!chegou(foco) && Date.now() < limite) {
      await pagina.waitForTimeout(50);
      foco = await emFoco();
    }
    assert.ok(chegou(foco), `o foco devia estar em ${esperado}, e está em ${foco}`);
  };
  /** O ponto da quadra, em metros, no lugar dele na tela. */
  const naTela = async ([x, y]) => {
    const quadra = pagina.getByTestId("quadra").filter({ visible: true }).last();
    const caixa = await quadra.boundingBox();
    const metro = caixa.width / 22.4;
    return { x: caixa.x + (x + 1.2) * metro, y: caixa.y + (y + 2) * metro };
  };
  const tocarNaQuadra = async (ponto) => {
    await pagina.waitForTimeout(450);
    const { x, y } = await naTela(ponto);
    await pagina.touchscreen.tap(x, y);
  };
  const cdp = await contexto.newCDPSession(pagina);
  const arrastar = async (de, ate) => {
    await pagina.waitForTimeout(450);
    const [a, b] = [await naTela(de), await naTela(ate)];
    const dedo = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    await dedo("touchStart", [a]);
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      await dedo("touchMove", [{ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }]);
    }
    await dedo("touchEnd", []);
  };
  const tecla = async (nome, vezes = 1) => {
    for (let i = 0; i < vezes; i++) await pagina.keyboard.press(nome);
  };
  return {
    contexto,
    pagina,
    erros,
    fora,
    botao,
    chave,
    ver,
    tocar,
    abrir,
    lerGuardado,
    minhas,
    conferirFoco,
    tocarNaQuadra,
    arrastar,
    tecla,
    /** Nenhum erro, e nada saiu desta máquina. */
    conferirSilencio() {
      assert.deepEqual(erros, []);
      assert.deepEqual(fora, []);
    },
  };
}

/** Nada rola, nada sai da tela, nome de botão não se corta e todo alvo tem tamanho de dedo. */
async function conferirTela({ pagina }, nome, { rola = false } = {}) {
  await pagina.waitForTimeout(450);
  const { width, height } = pagina.viewportSize();
  if (telas) {
    const pasta = join(telas, `${width}x${height}`);
    mkdirSync(pasta, { recursive: true });
    await pagina.screenshot({ path: join(pasta, `${nome}.png`) });
  }
  const problemas = await pagina.evaluate((podeRolar) => {
    const achados = [];
    for (const peca of document.querySelectorAll("*")) {
      const { overflowY, visibility } = getComputedStyle(peca);
      const sobra = peca.scrollHeight - peca.clientHeight;
      const aberta = peca.getBoundingClientRect().width > 0;
      if (!podeRolar && aberta && /auto|scroll/.test(overflowY) && sobra > 1) {
        achados.push(`rola ${sobra}px`);
      }
      if (!peca.matches("button, [role=button], a[href], input")) continue;
      const caixa = peca.getBoundingClientRect();
      // A tela de trás continua montada, sem tamanho.
      if (visibility === "hidden" || caixa.width === 0) continue;
      const quem = peca.getAttribute("aria-label") ?? peca.innerText;
      if (caixa.width < 44 || caixa.height < 44) {
        achados.push(`${quem}: ${caixa.width}x${caixa.height}`);
      }
      if (!podeRolar && (caixa.right > innerWidth + 1 || caixa.bottom > innerHeight + 1)) {
        achados.push(`${quem} fora da tela`);
      }
      for (const texto of peca.querySelectorAll("*")) {
        // A miniatura da lista corta de propósito: mostra um pedaço da quadra.
        if (podeRolar) break;
        if (texto.children.length === 0 && texto.scrollWidth > texto.clientWidth + 1) {
          achados.push(`${quem}: nome cortado`);
        }
      }
    }
    const { scrollWidth, scrollHeight } = document.documentElement;
    if (scrollWidth > innerWidth || scrollHeight > innerHeight) achados.push("a página rola");
    return achados;
  }, rola);
  assert.deepEqual(problemas, [], nome);
}

const quantos = ({ pagina }, texto) => pagina.getByText(texto).filter({ visible: true }).count();

async function comecarPelaLista(aparelho, posicao) {
  const { pagina, abrir, ver, tocar } = aparelho;
  await abrir("/");
  await ver(NOVO);
  await pagina.getByRole("link", { name: /Novo por aqui/ }).tap();
  await ver("Em que posição você joga?");
  await pagina.getByRole("radio", { name: NOMES[posicao] }).tap();
  await conferirTela(aparelho, `TutPosicao-${posicao}`);
  await tocar("Começar");
}

async function assistir(aparelho, posicao) {
  const { ver, tocar, pagina } = aparelho;
  await ver("Antes de começar");
  assert.equal(await pagina.getByRole("button", { name: /^Opções/ }).count(), 0);
  await conferirTela(aparelho, `TutVer-${posicao}`);
  await tocar("Primeiro passo");
  await ver("Passo 1 de 3");
  await pagina.waitForTimeout(1500);
  await conferirTela(aparelho, `TutVerCorrida-${posicao}`);
  await tocar("Próximo passo");
  await ver("Passo 2 de 3");
  await pagina.waitForTimeout(1500);
  await conferirTela(aparelho, `TutVerPasse-${posicao}`);
  await tocar("Próximo passo");
  await ver("Passo 3 de 3");
  await pagina.waitForTimeout(1500);
  await conferirTela(aparelho, `TutVerChute-${posicao}`);
  await tocar("Agora treine");
}

async function treinar(aparelho, posicao) {
  const { ver, tocar, tocarNaQuadra, pagina } = aparelho;
  for (const [i, destino] of CAMINHOS[posicao].entries()) {
    await ver(`Passo ${i + 1} de 3`);
    await ver("Toque na quadra, no lugar que você viu.");
    assert.equal(await pagina.getByRole("button", { name: /^Opções/ }).count(), 0);
    if (i === 0) await conferirTela(aparelho, `TutTreinar-${posicao}`);
    if (destino) {
      await tocarNaQuadra([destino[0] + 0.8, destino[1]]);
      await ver(/^Certo, a 0,8 m do combinado/);
      await ver("Até 2 m de distância conta como certo.");
    } else {
      await tocar("Fico parado");
      await ver("Certo, você fica parado");
      await ver("Nem todo passo é de correr. Guardar o lugar também conta.");
    }
    await pagina.waitForTimeout(1500);
    await conferirTela(aparelho, `TutResposta-${posicao}-${i + 1}`);
    await tocar("Continuar");
  }
  await ver("Você já sabe estudar uma tática");
  await pagina.waitForTimeout(500);
  await conferirTela(aparelho, `TutEstudar-${posicao}`);
}

async function criar(aparelho, posicao) {
  const { ver, tocar, arrastar, tocarNaQuadra, botao, pagina } = aparelho;
  await ver("Arraste a peça amarela para onde você vai correr.");
  await conferirTela(aparelho, `TutCriar-${posicao}`);
  assert.equal(await botao(/^Pronto\. Falta mover/).isDisabled(), true);
  const anel = pagina.getByTestId("anel-de-quem-recebe");
  await arrastar(INICIO[posicao], LEVA[posicao]);
  await ver("Agora o passe: toque em Dar a bola.");
  await conferirTela(aparelho, `TutCriarBola-${posicao}`);
  assert.equal(await anel.count(), 0);
  assert.equal(await botao(/^Pronto\. Falta o passe/).isDisabled(), true);
  assert.equal(await aparelho.chave(/^Curvar\. /).isDisabled(), true);
  await tocar("Dar a bola");
  await ver("Quem recebe? Toque em D.");
  await anel.waitFor();
  await conferirTela(aparelho, `TutCriarRecebe-${posicao}`);
  assert.equal(await botao(/^Dar a bola\. Agora, escolha quem recebe/).isDisabled(), true);
  assert.equal(await botao(/^Pronto\. Falta escolher quem recebe/).isDisabled(), true);
  await tocarNaQuadra(lugarDeD(posicao));
  await ver("É um passo: uma corrida e um passe ao mesmo tempo.");
  await conferirTela(aparelho, `TutCriarPronto-${posicao}`);
  assert.equal(await pagina.getByTestId("mao").count(), 0);
  await tocar("Pronto");
  await ver("Você criou um passo");
  await conferirTela(aparelho, `TutFim-${posicao}`);
}

const provas = {};
for (const tamanho of TAMANHOS) {
  const em = (nome) => `${nome}, em ${tamanho.width}x${tamanho.height}`;

  for (const posicao of Object.keys(NOMES)) {
    provas[em(`tudo por toque, como ${posicao}, até guardar e continuar`)] = async () => {
      const aparelho = await novoAparelho(tamanho);
      const { pagina, tocar, minhas, lerGuardado, ver, conferirSilencio } = aparelho;
      await comecarPelaLista(aparelho, posicao);
      assert.equal((await lerGuardado())["prancheta:posicao"], posicao);
      await assistir(aparelho, posicao);
      await treinar(aparelho, posicao);
      assert.equal((await lerGuardado())["prancheta:tutorial"], "estudou");
      await tocar("Aprender a criar");
      await criar(aparelho, posicao);
      assert.deepEqual(await minhas(), []);
      await tocar("Guardar e continuar");
      await pagina.waitForURL(/\/tatica\/[\w-]+\/editar$/);
      await pagina.getByText("Minha tática").filter({ visible: true }).last().waitFor();
      const [minha, ...outras] = await minhas();
      assert.deepEqual(outras, []);
      const [passo, ...resto] = minha.variantes[0].desenho.passos;
      assert.deepEqual(resto, []);
      assert.deepEqual(Object.keys(passo.movimentos), [posicao]);
      assert.equal(passo.bola, "D");
      // Voltar não passa pelo fim do tutorial outra vez, nem guarda de novo.
      await pagina.goBack();
      await pagina.waitForURL(`${site}/`);
      await ver("Minha tática");
      assert.equal((await minhas()).length, 1);
      assert.equal(await quantos(aparelho, NOVO), 0);
      conferirSilencio();
    };

    provas[em(`tudo pelo teclado, como ${posicao}`)] = async () => {
      const aparelho = await novoAparelho(tamanho, { hasTouch: false });
      const { pagina, abrir, ver, tecla, conferirFoco, minhas, conferirSilencio } = aparelho;
      const calma = () => pagina.waitForTimeout(500);
      await abrir("/");
      await ver(NOVO);
      await pagina.getByRole("link", { name: /Novo por aqui/ }).focus();
      await tecla("Enter");
      await ver("Em que posição você joga?");
      await pagina.getByRole("radio", { name: NOMES[posicao] }).focus();
      await tecla(" ");
      await pagina.getByRole("radio", { name: NOMES[posicao], checked: true }).waitFor();
      await tecla("Tab");
      await conferirFoco("Começar");
      await tecla("Enter");
      for (const nome of ["Primeiro passo", "Próximo passo", "Próximo passo", "Agora treine"]) {
        await calma();
        await conferirFoco(nome);
        await tecla("Enter");
      }
      let lugar = INICIO[posicao];
      for (const destino of CAMINHOS[posicao]) {
        await pagina.waitForTimeout(700);
        await conferirFoco("Mira");
        const [dx, dy] = destino ? [destino[0] - lugar[0], destino[1] - lugar[1]] : [0, 0];
        await tecla(dx > 0 ? "ArrowRight" : "ArrowLeft", Math.round(Math.abs(dx) / 0.5));
        await tecla(dy > 0 ? "ArrowDown" : "ArrowUp", Math.round(Math.abs(dy) / 0.5));
        if (destino) await ver("Mova a mira com as setas e confirme com Enter.");
        await tecla("Enter");
        await ver(/^Certo, /);
        await calma();
        await conferirFoco("Continuar");
        await tecla("Enter");
        lugar = destino ?? lugar;
      }
      await calma();
      await conferirFoco("Aprender a criar");
      await tecla("Enter");
      await ver("Mova a peça amarela com as setas e confirme com Enter.");
      await conferirFoco(new RegExp(`^${NOMES[posicao]}`));
      // Enter sem ter saído do lugar explica, e não avança.
      await tecla("Enter");
      await ver("Ela não saiu do lugar. Use as setas e depois Enter.");
      await tecla("ArrowUp", 4);
      await conferirTela(aparelho, `teclado-criar-${posicao}`);
      await tecla("Enter");
      await ver("Agora o passe: toque em Dar a bola.");
      await conferirFoco("Dar a bola");
      await tecla("Enter");
      await ver("Quem recebe? Leve a mira até D e confirme com Enter.");
      await conferirFoco("Mira");
      // Sem andar, a mira ainda está na bola.
      await tecla("Enter");
      await ver("Quase. Leve a mira até D, com o círculo branco tracejado.");
      await tecla("ArrowRight", 11);
      // As quatro setas de antes já subiram dois metros quem corre: F leva a bola, e D fica mais longe dela.
      await tecla("ArrowUp", posicao === "F" ? 2 : posicao === "D" ? 10 : 6);
      await conferirTela(aparelho, `teclado-recebe-${posicao}`);
      await tecla("Enter");
      await ver("É um passo: uma corrida e um passe ao mesmo tempo.");
      await calma();
      await conferirFoco("Pronto");
      await tecla("Enter");
      await ver("Você criou um passo");
      await calma();
      await conferirFoco("Guardar e continuar");
      await tecla("Enter");
      await pagina.waitForURL(/\/tatica\/[\w-]+\/editar$/);
      assert.equal((await minhas()).length, 1);
      conferirSilencio();
    };
  }

  provas[em("sair e continuar em cada parte, e o voltar do navegador")] = async () => {
    const aparelho = await novoAparelho(tamanho);
    const { pagina, ver, tocar, abrir, conferirSilencio } = aparelho;
    const voltarPeloCartao = async (parte) => {
      await ver(CONTINUE);
      await ver(parte);
      assert.equal(await quantos(aparelho, INSTALAR), 0);
      await pagina.getByRole("link", { name: /Continue de onde parou/ }).tap();
    };
    await comecarPelaLista(aparelho, "E");
    await ver("Antes de começar");
    await tocar("Sair");
    await pagina.waitForURL(`${site}/`);
    await voltarPeloCartao("Parte 1 de 3 · Assistir");
    await ver("Antes de começar");
    await pagina.goBack();
    await pagina.waitForURL(`${site}/`);
    await voltarPeloCartao("Parte 1 de 3 · Assistir");
    await assistir(aparelho, "E");
    await ver("Para onde você vai?");
    await tocar("Sair");
    await ver("Parte 2 de 3 · Treinar");
    await conferirTela(aparelho, "TutListaContinua", { rola: true });
    // Recarregar a lista, e depois o tutorial, não perde o lugar.
    await abrir("/");
    await voltarPeloCartao("Parte 2 de 3 · Treinar");
    await ver("Para onde você vai?");
    await pagina.reload();
    await ver("Para onde você vai?");
    await treinar(aparelho, "E");
    await tocar("Aprender a criar");
    await ver("Arraste a peça amarela para onde você vai correr.");
    await pagina.reload();
    await ver("Arraste a peça amarela para onde você vai correr.");
    await tocar("Sair");
    await voltarPeloCartao("Parte 3 de 3 · Criar um passo");
    await criar(aparelho, "E");
    await tocar("Ver as táticas");
    await pagina.waitForURL(`${site}/`);
    assert.deepEqual(await aparelho.minhas(), [], "gravou sem pedir");
    assert.equal(await quantos(aparelho, CONTINUE), 0);
    await ver(INSTALAR);
    conferirSilencio();
  };

  provas[em("erros ensinam: toque longe, parado na hora de correr, tocar na hora de ficar")] =
    async () => {
      /** A cor no meio da ponta da seta amarela, que é o que a frase manda olhar. Nula se não há seta. */
      const corDaPonta = async ({ pagina }) => {
        const lugar = await pagina.evaluate(() => {
          // A ponta é preenchida e gira no lugar; as peças amarelas não giram.
          const ponta = [...document.querySelectorAll('path[transform*="rotate"]')].find(
            (peca) => peca.getAttribute("fill") === "#FFC928" && peca.checkVisibility(),
          );
          if (!ponta) return null;
          const meio = new DOMPoint(-0.5, 0).matrixTransform(ponta.getScreenCTM());
          return { x: meio.x, y: meio.y };
        });
        if (!lugar) return null;
        const foto = (await pagina.screenshot()).toString("base64");
        return pagina.evaluate(
          async ({ foto, x, y }) => {
            const imagem = new Image();
            imagem.src = `data:image/png;base64,${foto}`;
            await imagem.decode();
            const tela = document.createElement("canvas");
            [tela.width, tela.height] = [imagem.width, imagem.height];
            const pincel = tela.getContext("2d");
            pincel.drawImage(imagem, 0, 0);
            return [...pincel.getImageData(Math.round(x), Math.round(y), 1, 1).data].slice(0, 3);
          },
          { foto, ...lugar },
        );
      };
      // Quem ficou parado tem por cima dela o tracejado da distância, que a escurece.
      const amarela = (cor) => cor !== null && cor[0] > 150 && cor[1] > 120 && cor[2] < 90;

      for (const reducedMotion of ["no-preference", "reduce"]) {
        for (const posicao of Object.keys(NOMES)) {
          for (const errar of ["longe", "parado"]) {
            const aparelho = await novoAparelho(tamanho, {
              reducedMotion,
              guardado: { "prancheta:tutorial": "treinar", "prancheta:posicao": posicao },
            });
            const { abrir, ver, tocar, tocarNaQuadra, pagina } = aparelho;
            await abrir("/como-usar");
            for (const [i, destino] of CAMINHOS[posicao].entries()) {
              await ver(`Passo ${i + 1} de 3`);
              if (errar === "parado") await tocar("Fico parado");
              else await tocarNaQuadra([19, 19]);
              if (destino) {
                await ver(
                  errar === "longe"
                    ? "A sua seta amarela termina no lugar combinado. Veja de novo o caminho."
                    : "Neste passo você corre até o fim da seta amarela.",
                );
              } else if (errar === "longe") {
                await ver("Era para ficar parado");
                await ver(
                  "Neste passo você guarda o lugar. Quando for assim, toque em Fico parado.",
                );
              } else await ver("Certo, você fica parado");
              await pagina.waitForTimeout(1700);
              const cor = await corDaPonta(aparelho);
              const nome = `resposta-${errar}-${posicao}-${i + 1}${reducedMotion === "reduce" ? "-sem-movimento" : ""}`;
              assert.equal(amarela(cor), destino !== null, `${nome}: ${cor}`);
              await conferirTela(aparelho, nome);
              if (i === 0) await tocar("Ver de novo");
              await tocar("Continuar");
            }
            await ver("Você já sabe estudar uma tática");
            aparelho.conferirSilencio();
            await aparelho.contexto.close();
          }
        }
      }
    };

  provas[em("arrastar pouco não avança, e só responde o que a tarefa pede")] = async () => {
    const aparelho = await novoAparelho(tamanho, {
      guardado: { "prancheta:tutorial": "criar", "prancheta:posicao": "P" },
    });
    const { abrir, ver, arrastar, tocarNaQuadra, botao, pagina, tocar } = aparelho;
    await abrir("/como-usar");
    await ver("Arraste a peça amarela para onde você vai correr.");
    await arrastar(INICIO.F, [13, 15]);
    await ver("Arraste a peça amarela para onde você vai correr.");
    assert.equal(await botao(/^Dar a bola\. Primeiro/).isDisabled(), true);
    for (const nome of [/^Curvar\. Primeiro/, /^Bloquear\. Primeiro/]) {
      assert.equal(await aparelho.chave(nome).isDisabled(), true);
    }
    await tocarNaQuadra(INICIO.P);
    await ver("Foi pouco. Segure a peça amarela e arraste mais longe.");
    await conferirTela(aparelho, "foi-pouco");
    // Um dedo que treme: na tela anda mais que um toque, na quadra menos que uma corrida.
    const { x, y } = await pagina.getByTestId("quadra").last().boundingBox();
    assert.ok(x >= 0 && y >= 0);
    await arrastar(INICIO.P, [10.25, 5.5]);
    await ver("Foi pouco. Segure a peça amarela e arraste mais longe.");
    await arrastar(INICIO.P, LEVA.P);
    await ver("Agora o passe: toque em Dar a bola.");
    // As outras não respondem, e D antes da ferramenta diz por onde começar.
    await arrastar(INICIO.F, [13, 15]);
    await ver("Agora o passe: toque em Dar a bola.");
    await tocarNaQuadra(INICIO.D);
    await ver("Quase. Comece por Dar a bola, depois toque em D.");
    await conferirTela(aparelho, "antes-da-ferramenta");
    await tocar("Dar a bola");
    for (const errado of [INICIO.E, INICIO.F, [2, 3]]) {
      await tocarNaQuadra(errado);
      await ver("Quase. Toque em D, com o círculo branco tracejado.");
    }
    await conferirTela(aparelho, "outra-peca");
    await tocarNaQuadra(INICIO.D);
    await tocar("Pronto");
    await ver("Você criou um passo");
    await tocar("Guardar e continuar");
    await pagina.waitForURL(/\/editar$/);
    const [minha] = await aparelho.minhas();
    assert.deepEqual(Object.keys(minha.variantes[0].desenho.passos[0].movimentos), ["P"]);
    aparelho.conferirSilencio();
  };

  provas[em("o editor de verdade pede os mesmos toques e dá o mesmo desenho")] = async () => {
    for (const posicao of Object.keys(NOMES)) {
      /** O que o tutorial ensina, sem nada que só exista nele. */
      const correrEPassar = async ({ arrastar, tocar, tocarNaQuadra }) => {
        await arrastar(INICIO[posicao], LEVA[posicao]);
        await tocar("Dar a bola");
        await tocarNaQuadra(lugarDeD(posicao));
      };
      const aluno = await novoAparelho(tamanho, {
        guardado: { "prancheta:tutorial": "criar", "prancheta:posicao": posicao },
      });
      await aluno.abrir("/como-usar");
      await aluno.ver("Arraste a peça amarela para onde você vai correr.");
      await correrEPassar(aluno);
      await aluno.tocar("Pronto");
      await aluno.tocar("Guardar e continuar");
      await aluno.pagina.waitForURL(/\/editar$/);
      const [ensinada] = await aluno.minhas();

      const branca = structuredClone(ensinada);
      branca.variantes[0].desenho.passos = [];
      const autor = await novoAparelho(tamanho, {
        guardado: { [`prancheta:tatica:${branca.id}`]: JSON.stringify(branca) },
      });
      await autor.abrir(`/tatica/${branca.id}/editar`);
      await autor.tocar("Gravar o primeiro passo");
      await correrEPassar(autor);
      await autor.tocar("Concluir");
      await autor.pagina.waitForURL((url) => !url.pathname.endsWith("/editar"));
      const [feita] = await autor.minhas();

      const [deLa, daqui] = [feita, ensinada].map(({ variantes }) => variantes[0].desenho);
      assert.deepEqual(deLa.inicio, daqui.inicio);
      assert.equal(deLa.passos.length, 1);
      const semLugar = ({ passos: [passo] }) => ({
        ...passo,
        movimentos: Object.keys(passo.movimentos),
      });
      assert.deepEqual(semLugar(deLa), semLugar(daqui));
      // As quadras têm tamanhos diferentes, e o dedo cai em pixels inteiros.
      const [la, aqui] = [deLa, daqui].map(({ passos }) => passos[0].movimentos[posicao].ate);
      assert.ok(Math.hypot(la[0] - aqui[0], la[1] - aqui[1]) < 0.2, `${la} e ${aqui}`);
      aluno.conferirSilencio();
      autor.conferirSilencio();
      await aluno.contexto.close();
      await autor.contexto.close();
    }
  };

  provas[em("toque duplo em cada botão não pula tela nem guarda duas vezes")] = async () => {
    const aparelho = await novoAparelho(tamanho);
    const { pagina, abrir, ver, botao, arrastar, tocarNaQuadra } = aparelho;
    const tocarDuas = async (nome) => {
      await botao(nome).waitFor();
      await pagina.waitForTimeout(500);
      const { x, y, width, height } = await botao(nome).boundingBox();
      await pagina.touchscreen.tap(x + width / 2, y + height / 2);
      await pagina.waitForTimeout(60);
      await pagina.touchscreen.tap(x + width / 2, y + height / 2);
    };
    await abrir("/como-usar");
    await pagina.getByRole("radio", { name: "Ala esquerda" }).tap();
    await tocarDuas("Começar");
    await pagina.waitForTimeout(500);
    await ver("Antes de começar");
    await tocarDuas("Primeiro passo");
    await ver(/Passo [12] de 3/);
    while (await botao("Próximo passo").count()) await tocarDuas("Próximo passo");
    await ver("Passo 3 de 3");
    await tocarDuas("Agora treine");
    await pagina.waitForTimeout(500);
    await ver("Para onde você vai?");
    for (let i = 1; i <= 3; i++) {
      await ver(`Passo ${i} de 3`);
      await tocarDuas("Fico parado");
      await tocarDuas("Continuar");
    }
    await pagina.waitForTimeout(500);
    await ver("Você já sabe estudar uma tática");
    await tocarDuas("Aprender a criar");
    await arrastar(INICIO.E, LEVA.E);
    await tocarDuas("Dar a bola");
    await pagina.waitForTimeout(500);
    await ver("Quem recebe? Toque em D.");
    await tocarNaQuadra(INICIO.D);
    await tocarDuas("Pronto");
    await pagina.waitForTimeout(500);
    await ver("Você criou um passo");
    await tocarDuas("Guardar e continuar");
    await pagina.waitForURL(/\/editar$/);
    await pagina.waitForTimeout(500);
    assert.equal((await aparelho.minhas()).length, 1);
    await botao("1", false).waitFor();
    aparelho.conferirSilencio();
  };

  provas[em("a lista: o cartão não pisca nem empurra, e nunca aparece com o convite")] =
    async () => {
      const casos = [
        [{}, NOVO],
        [{ "prancheta:tutorial": "treinar" }, "Parte 2 de 3 · Treinar"],
        [{ "prancheta:tutorial": "feito" }, null],
        [{ "prancheta:tutorial": "dispensado" }, null],
        [{ "prancheta:posicao": "P" }, null],
        // De uma tática que já não existe: a marca numa da lista acrescenta uma linha ao cartão dela.
        [{ "prancheta:estudo:apagada": "2026-01-01T00:00:00.000Z" }, null],
      ];
      for (const [guardado, esperado] of casos) {
        const aparelho = await novoAparelho(tamanho, {
          guardado: { ...guardado, "prancheta:convite-de-instalar": "dispensado" },
        });
        const { pagina, abrir, ver, conferirSilencio } = aparelho;
        // A primeira pintura tem de ser igual à última: quem manda é a altura do primeiro cartão de tática.
        await pagina.addInitScript(() => {
          window.alturas = [];
          const medir = () => {
            const tatica = document.querySelector('a[href*="/tatica/"]');
            const cartao = document.getElementById("cartao-do-tutorial");
            const visto =
              cartao && getComputedStyle(cartao).display !== "none"
                ? getComputedStyle(cartao).visibility === "hidden"
                  ? "guardando o lugar"
                  : cartao.innerText.split("\n")[0]
                : "sem cartão";
            const agora = tatica && `${visto} ${tatica.getBoundingClientRect().top}`;
            if (agora && window.alturas.at(-1) !== agora) window.alturas.push(agora);
            requestAnimationFrame(medir);
          };
          medir();
        });
        await abrir("/");
        await ver("Diagonal");
        if (esperado) await ver(esperado);
        await pagina.waitForTimeout(800);
        const { alturas, saltos } = await pagina.evaluate(() => ({
          alturas: window.alturas,
          saltos: window.saltos,
        }));
        const topos = new Set(alturas.map((altura) => altura.split(" ").at(-1)));
        assert.equal(topos.size, 1, `a lista andou: ${alturas.join(" | ")}`);
        const vistos = alturas.map((altura) => altura.replace(/ [\d.]+$/, ""));
        assert.deepEqual(
          vistos.filter((visto) => visto !== "guardando o lugar"),
          [esperado === null ? "sem cartão" : esperado === NOVO ? NOVO : CONTINUE],
        );
        assert.deepEqual(saltos, []);
        conferirSilencio();
        await aparelho.contexto.close();
      }

      const aparelho = await novoAparelho(tamanho);
      const { pagina, abrir, ver, botao, conferirSilencio } = aparelho;
      await abrir("/");
      await ver(NOVO);
      await conferirTela(aparelho, "TutLista", { rola: true });
      assert.equal(await quantos(aparelho, INSTALAR), 0);
      // O segundo toque cairia no que subiu para o lugar do cartão.
      await pagina.waitForTimeout(500);
      const { x, y } = await botao("Dispensar").boundingBox();
      await pagina.touchscreen.tap(x + 22, y + 22);
      await pagina.waitForTimeout(60);
      await pagina.touchscreen.tap(x + 22, y + 22);
      await ver(INSTALAR);
      await pagina.waitForTimeout(600);
      assert.equal(pagina.url(), `${site}/`);
      assert.equal(await quantos(aparelho, NOVO), 0);
      await abrir("/");
      await ver(INSTALAR);
      assert.equal(await quantos(aparelho, NOVO), 0);
      const fim = pagina.getByRole("link", { name: "Como usar o app" });
      await fim.scrollIntoViewIfNeeded();
      await conferirTela(aparelho, "TutListaFim", { rola: true });
      await fim.tap();
      await ver("Em que posição você joga?");
      conferirSilencio();
    };

  provas[em("quem não sabe a posição segue como ala esquerda, sem gravar")] = async () => {
    const aparelho = await novoAparelho(tamanho);
    const { abrir, ver, tocar, lerGuardado, botao, pagina } = aparelho;
    await abrir("/como-usar");
    await ver("Em que posição você joga?");
    assert.equal(await botao(/^Começar\. Escolha antes/).isDisabled(), true);
    await conferirTela(aparelho, "sem-posicao");
    await tocar("Sou goleiro ou ainda não sei");
    await assistir(aparelho, "sem");
    await pagina.getByRole("img", { name: "Você é E, ala esquerda." }).waitFor();
    const guardado = await lerGuardado();
    assert.equal(guardado["prancheta:posicao"], undefined);
    aparelho.conferirSilencio();
  };

  provas[em("recarregar em qualquer tela segue da parte certa, com a posição de quem não disse")] =
    async () => {
      const aparelho = await novoAparelho(tamanho, { guardado: { "prancheta:posicao": "P" } });
      const { abrir, ver, tocar, pagina } = aparelho;
      const souE = () => pagina.getByRole("img", { name: "Você é E, ala esquerda." }).waitFor();
      await abrir("/como-usar?recomecar=sim");
      await ver("Você é a peça amarela na quadra.");
      await tocar("Sou goleiro ou ainda não sei");
      await ver("Antes de começar");
      await pagina.reload();
      await assistir(aparelho, "sem");
      await pagina.reload();
      await souE();
      await treinar(aparelho, "E");
      await conferirTela(aparelho, "estudou");
      await pagina.reload();
      await ver("Você já sabe estudar uma tática");
      await souE();
      await conferirTela(aparelho, "estudou-recarregado");
      await tocar("Aprender a criar");
      await criar(aparelho, "E");
      await pagina.reload();
      // O passo que não foi guardado não volta: a parte recomeça.
      await ver("Arraste a peça amarela para onde você vai correr.");
      await criar(aparelho, "E");
      await tocar("Ver as táticas");
      await pagina.waitForURL(`${site}/`);
      assert.equal(await quantos(aparelho, CONTINUE), 0);
      assert.equal((await aparelho.lerGuardado())["prancheta:posicao"], "P");
      aparelho.conferirSilencio();
    };

  provas[em("com o aparelho cheio, o cartão dispensado não volta nesta visita")] = async () => {
    const aparelho = await novoAparelho(tamanho, {
      guardado: { "prancheta:tutorial": "treinar" },
    });
    const { abrir, ver, tocar, pagina } = aparelho;
    await abrir("/");
    await ver(CONTINUE);
    await pagina.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException("cheio", "QuotaExceededError");
      };
    });
    await tocar("Dispensar");
    await pagina.waitForTimeout(600);
    assert.equal(await quantos(aparelho, CONTINUE), 0);
    await pagina
      .getByRole("link", { name: /Diagonal/ })
      .first()
      .tap();
    await pagina.waitForURL(/\/tatica\//);
    await pagina.goBack();
    await pagina.waitForURL(`${site}/`);
    await pagina.waitForTimeout(600);
    assert.equal(await quantos(aparelho, CONTINUE), 0);
  };

  provas[em("no fim da lista recomeça, com a posição marcada, e recarregar não volta ao começo")] =
    async () => {
      const aparelho = await novoAparelho(tamanho, {
        guardado: { "prancheta:tutorial": "criar", "prancheta:posicao": "P" },
      });
      const { abrir, ver, tocar, pagina } = aparelho;
      await abrir("/");
      const fim = pagina.getByRole("link", { name: "Como usar o app" });
      await fim.scrollIntoViewIfNeeded();
      await fim.tap();
      await pagina.getByRole("radio", { name: "Pivô", checked: true }).waitFor();
      await tocar("Começar");
      await ver("Antes de começar");
      await tocar("Primeiro passo");
      await pagina.reload();
      await ver("Antes de começar");
      aparelho.conferirSilencio();
    };

  provas[em("sem internet, depois da primeira visita, o tutorial vai até o fim")] = async () => {
    const aparelho = await novoAparelho(tamanho);
    const { abrir, pagina, tocar, minhas, ver } = aparelho;
    await abrir("/");
    // O `waitForFunction` não espera promessa: aqui se pergunta de novo até a versão estar toda guardada.
    const guardou = () =>
      pagina.evaluate(async (lista) => {
        const pronta = (await caches.has("prancheta:estado")) && (await caches.match(lista));
        return Boolean(pronta && navigator.serviceWorker.controller);
      }, `${site}/versao.json`);
    for (let i = 0; !(await guardou()); i++) {
      assert.ok(i < 200, "o app não se guardou no aparelho");
      await pagina.waitForTimeout(100);
    }
    await servidor.mudarRede({ fora: true });
    try {
      await comecarPelaLista(aparelho, "E");
      await assistir(aparelho, "sem-internet");
      await ver("Para onde você vai?");
      await pagina.reload();
      await treinar(aparelho, "E");
      await tocar("Aprender a criar");
      await criar(aparelho, "E");
      await tocar("Guardar e continuar");
      await pagina.waitForURL(/\/editar$/);
      assert.equal((await minhas()).length, 1);
      assert.deepEqual(aparelho.erros, []);
    } finally {
      await servidor.mudarRede({});
    }
  };

  provas[em("quem pede menos movimento vê a mão parada")] = async () => {
    for (const reducedMotion of ["reduce", "no-preference"]) {
      const aparelho = await novoAparelho(tamanho, {
        reducedMotion,
        guardado: { "prancheta:tutorial": "criar", "prancheta:posicao": "E" },
      });
      await aparelho.abrir("/como-usar");
      const mao = aparelho.pagina.getByTestId("mao");
      await mao.waitFor();
      const lugares = new Set();
      for (let i = 0; i < 12; i++) {
        lugares.add(await mao.evaluate((peca) => peca.style.transform));
        await aparelho.pagina.waitForTimeout(150);
      }
      assert.equal(lugares.size === 1, reducedMotion === "reduce", [...lugares].join(" | "));
    }
  };

  /** Uma pessoa que acaba de criar a equipe dela neste aparelho. */
  async function novoNaEquipe(nome) {
    servidor.publicar(comEquipe);
    await servico.cadastrar(`${nome} ${tamanho.width}`);
    const aparelho = await novoAparelho(tamanho, { doServico: true });
    const { pagina, abrir, tocar, ver } = aparelho;
    await abrir("/equipe");
    await tocar("Entrar com o Google");
    await pagina.getByRole("link", { name: `${nome} ${tamanho.width}` }).click();
    await pagina.getByLabel("Nome da equipe").fill(`Equipe ${nome} ${tamanho.width}`);
    await tocar("Criar equipe");
    await ver("Quem está aqui");
    return aparelho;
  }
  const contarTaticas = async () =>
    (await servico.api.admin("select count(*)::int n from prancheta.tatica"))[0].n;
  const criarNaEquipe = async (aparelho, { peloCartao = false } = {}) => {
    await aparelho.pagina.evaluate(() => {
      localStorage.setItem("prancheta:tutorial", "criar");
      localStorage.setItem("prancheta:posicao", "E");
    });
    await aparelho.abrir("/");
    if (peloCartao) await aparelho.pagina.getByRole("link", { name: CONTINUE }).tap();
    else await aparelho.pagina.goto(`${site}/como-usar`);
    await criar(aparelho, "E");
  };

  provas[em("na equipe, o cartão e o link não piscam nem empurram a lista")] = async () => {
    const aparelho = await novoNaEquipe("Ana");
    const { pagina, contexto, abrir, ver, tocar, lerGuardado } = aparelho;
    /** O que se viu, quadro a quadro, e a que distância do cartão ficou a primeira tática. */
    const gravarQuadros = () => {
      window.quadros = [];
      window.topos = new Set();
      const aVista = (peca) => peca !== null && peca.checkVisibility({ visibilityProperty: true });
      const achar = (seletor) => [...document.querySelectorAll(seletor)].find(aVista) ?? null;
      const topo = (peca) => peca && Math.round(peca.getBoundingClientRect().top);
      const medir = () => {
        const cartao = achar("#cartao-do-tutorial");
        const tatica = achar('a[href*="/tatica/"]');
        const agora = JSON.stringify({
          cartao: cartao && cartao.innerText.split("\n")[0],
          link: achar('a[href*="recomecar"]') !== null,
          tatica: tatica !== null,
          vao: cartao && tatica && topo(tatica) - topo(cartao),
        });
        if (tatica) window.topos.add(topo(tatica));
        if (document.body && window.quadros.at(-1) !== agora) window.quadros.push(agora);
        requestAnimationFrame(medir);
      };
      medir();
    };
    await pagina.addInitScript(gravarQuadros);
    const cdp = await contexto.newCDPSession(pagina);
    async function verQuadros(tutorial, texto, chegar = () => abrir("/")) {
      await pagina.evaluate((valor) => {
        localStorage.removeItem("prancheta:posicao");
        if (valor === null) localStorage.removeItem("prancheta:tutorial");
        else localStorage.setItem("prancheta:tutorial", valor);
      }, tutorial);
      await chegar();
      await ver(texto);
      await pagina.waitForTimeout(2000);
      return (await pagina.evaluate(() => window.quadros)).map((quadro) => JSON.parse(quadro));
    }
    const NADA = { cartao: null, link: false, tatica: false, vao: null };
    const CASOS = [
      [null, NOVO],
      ["treinar", CONTINUE],
      ["feito", null],
    ];
    /** Uma lista só, que chega inteira: antes dela, nada. */
    const conferirChegada = (quadros, cartao, nome) => {
      const [inteira] = quadros.filter(({ tatica }) => tatica);
      assert.ok(inteira, nome);
      assert.deepEqual(
        { ...inteira, vao: null },
        { cartao, link: true, tatica: true, vao: null },
        nome,
      );
      const outros = quadros.filter((quadro) => JSON.stringify(quadro) !== JSON.stringify(inteira));
      assert.ok(
        outros.every((quadro) => JSON.stringify(quadro) === JSON.stringify(NADA)),
        `${nome}: ${JSON.stringify(quadros)}`,
      );
      assert.deepEqual(quadros.at(-1), inteira, nome);
    };

    // A primeira vez na lista, vindo da aba Equipe, sem recarregar.
    const VAZIA = "A equipe ainda não tem táticas";
    const daAba = () => pagina.getByText("Táticas", { exact: true }).last().click();
    const primeira = await verQuadros(null, VAZIA, async () => {
      await abrir("/equipe");
      await ver("Quem está aqui");
      await pagina.evaluate(() => void (window.quadros = []));
      await daAba();
    });
    assert.ok(
      primeira.every((quadro) => JSON.stringify(quadro) === JSON.stringify(NADA)),
      `da aba: ${JSON.stringify(primeira)}`,
    );
    for (const rate of [1, 4]) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      for (const [tutorial] of CASOS) {
        assert.deepEqual(await verQuadros(tutorial, VAZIA), [NADA], `vazia, ${tutorial}, ${rate}×`);
      }
    }

    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await criarNaEquipe(aparelho);
    await tocar("Guardar e continuar");
    await pagina.waitForURL(/\/editar$/);
    const [cheia, semRede, porEnviar] = ["com táticas", "sem rede", "por enviar"];
    for (const rate of [1, 4]) {
      await cdp.send("Emulation.setCPUThrottlingRate", { rate });
      for (const [tutorial, cartao] of CASOS) {
        conferirChegada(await verQuadros(tutorial, "Minha tática"), cartao, `${cheia}, ${rate}×`);
      }
      await contexto.route(/127\.0\.0\.1:4811/, (rota) => rota.abort());
      for (const [tutorial, cartao] of CASOS) {
        conferirChegada(
          await verQuadros(tutorial, /^Sem internet/),
          cartao,
          `${semRede}, ${rate}×`,
        );
        if (rate === 1) await conferirTela(aparelho, `equipe-sem-rede-${tutorial}`, { rola: true });
      }
      await contexto.unroute(/127\.0\.0\.1:4811/);
    }

    // Quem tem equipe e está em "Só neste celular": nada some da página exportada.
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await pagina.evaluate(() => {
      localStorage.setItem("prancheta:equipe:no-celular", "sim");
      // O convite de instalar só chega depois da leitura, com equipe ou sem: aqui se mede o do tutorial.
      localStorage.setItem("prancheta:convite-de-instalar", "1");
    });
    for (const [tutorial, cartao] of CASOS) {
      const quadros = await verQuadros(tutorial, "Como usar o app");
      const nome = `só neste celular, ${tutorial}: ${JSON.stringify(quadros)}`;
      assert.equal(quadros.at(-1).cartao, cartao, nome);
      // Enquanto não se sabe onde a pessoa parou, o cartão está ali sem aparecer.
      const vistos = quadros.slice(quadros.findIndex(({ tatica }) => tatica));
      assert.ok(
        vistos.every(
          (quadro) => quadro.tatica && quadro.link && [cartao, null].includes(quadro.cartao),
        ),
        nome,
      );
      assert.equal(await pagina.evaluate(() => window.topos.size), 1, nome);
    }
    await pagina.evaluate(() => localStorage.removeItem("prancheta:equipe:no-celular"));

    // Um passo guardado sem rede fica por enviar.
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await criarNaEquipe(aparelho);
    await contexto.route(/127\.0\.0\.1:4811/, (rota) => rota.abort());
    await tocar("Guardar e continuar");
    await ver("Guardar e continuar");
    await tocar("Ver as táticas");
    await ver("Você criou Minha tática 2");
    assert.ok(Object.keys(await lerGuardado()).some((chave) => chave.includes(":rascunho:")));
    for (const rede of [false, true]) {
      if (rede) await contexto.unroute(/127\.0\.0\.1:4811/);
      for (const [tutorial] of CASOS) {
        const quadros = await verQuadros(tutorial, "Você criou Minha tática 2");
        conferirChegada(quadros, null, porEnviar);
      }
    }
    await conferirTela(aparelho, "equipe-por-enviar", { rola: true });
    assert.deepEqual(aparelho.erros, []);
  };

  provas[em("na equipe com a rede ruim, diz que guarda, deixa sair e não traz de volta")] =
    async () => {
      const aparelho = await novoNaEquipe("Bia");
      const { pagina, tocar, ver, botao } = aparelho;
      const PENDENTE = /^Você criou Minha tática/;
      const gravando = /gravar_tatica/;
      const sair = {
        "Ver as táticas": () => botao("Ver as táticas").tap(),
        "o voltar do navegador": () => pagina.goBack(),
      };
      let antes = await contarTaticas();
      for (const [nome, ir] of Object.entries(sair)) {
        // Voltar só fica dentro do app se foi por dentro dele que se chegou.
        await criarNaEquipe(aparelho, { peloCartao: ir !== sair["Ver as táticas"] });
        const presas = servico.segurar(gravando);
        await tocar("Guardar e continuar");
        await ver("Guardando…");
        if (ir === sair["Ver as táticas"]) await conferirTela(aparelho, "guardando");
        for (let i = 0; i < 50 && presas.noAr().length === 0; i++) await pagina.waitForTimeout(100);
        assert.equal(presas.noAr().length, 1);
        await ir();
        await pagina.waitForURL(`${site}/`);
        await ver(PENDENTE);
        presas.soltar();
        await pagina.waitForTimeout(2000);
        assert.equal(pagina.url(), `${site}/`, nome);
        assert.equal(await contarTaticas(), ++antes, nome);
        assert.equal(await quantos(aparelho, PENDENTE), 0, nome);
      }

      // A equipe não responde em 15 s: a falha chega depois da saída, e a lista continua dizendo.
      await criarNaEquipe(aparelho, { peloCartao: true });
      const presas = servico.segurar(gravando);
      await tocar("Guardar e continuar");
      await ver("Guardando…");
      await tocar("Ver as táticas");
      await pagina.waitForURL(`${site}/`);
      await pagina.waitForTimeout(16_000);
      assert.equal(pagina.url(), `${site}/`);
      await ver(PENDENTE);
      await conferirTela(aparelho, "equipe-saiu-sem-guardar", { rola: true });
      // O servidor a recebeu, e só a resposta se perdeu: enviar de novo não faz outra.
      presas.soltar();
      await pagina.getByRole("button", { name: PENDENTE }).tap();
      await pagina.getByText(PENDENTE).waitFor({ state: "detached" });
      assert.equal(await contarTaticas(), ++antes);
      assert.deepEqual(aparelho.erros, []);
    };

  provas[em("a tática do tutorial não existe fora dele")] = async () => {
    const aparelho = await novoAparelho(tamanho);
    const { abrir, ver, pagina } = aparelho;
    await abrir("/");
    await ver("Diagonal");
    await pagina.getByLabel("Buscar tática").fill("como usar");
    assert.equal(await pagina.locator('a[href*="/tatica/"]').count(), 0);
    await abrir("/tatica/tutorial");
    await ver("Esta tática não está aqui");
  };
}

let falhas = 0;
const filtro = process.env.SO ?? "";
for (const [nome, provar] of Object.entries(provas).filter(([nome]) => nome.includes(filtro))) {
  servidor.publicar(semEquipe);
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
await servico.parar();
process.exit(falhas > 0 ? 1 : 0);

async function fotografarFalha(numero) {
  const paginas = navegador.contexts().flatMap((contexto) => contexto.pages());
  for (const [i, pagina] of paginas.entries()) {
    await pagina.screenshot({ path: join(telas, `falha-${numero}-${i}.png`) }).catch(() => null);
  }
}
