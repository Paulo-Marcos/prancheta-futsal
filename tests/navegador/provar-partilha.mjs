// Prova no navegador as táticas e os treinos da equipe, com duas pessoas em dois aparelhos, contra o
// login e a API falsos e o banco dos testes: levar, ver, mudar, conflito, sem internet e saída. Fora do
// portão, porque o Playwright não é dependência do projeto.
//   node tests/navegador/provar-partilha.mjs <exportação sem a equipe> <com a equipe> [pasta das telas]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { escreverLink } from "../equipe/apoio/doApp.mjs";
import { montarTatica, montarTreino } from "../equipe/apoio/exemplos.mjs";
import { subirServicoFalso } from "./servicoFalso.mjs";
import { subirServidor } from "./servidor.mjs";

const global = execFileSync("npm", ["root", "-g"], { encoding: "utf8", timeout: 20_000 }).trim();
const { chromium } = createRequire(`${global}/`)("playwright");
const [semEquipe, comEquipe, telas] = process.argv.slice(2);

const TAMANHOS = [
  { width: 390, height: 664 },
  { width: 360, height: 560 },
];
const servidor = await subirServidor(4703);
const site = servidor.endereco;
const servico = await subirServicoFalso(4811, site);
const navegador = await chromium.launch();

async function novoAparelho(tamanho) {
  const contexto = await navegador.newContext({ viewport: tamanho, locale: "pt-BR" });
  contexto.setDefaultTimeout(8000);
  return abrirAba(contexto);
}
const outraAba = ({ contexto }) => abrirAba(contexto);

async function abrirAba(contexto) {
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on("pageerror", (erro) => erros.push(erro.message));
  pagina.on("console", (recado) => {
    const { url } = recado.location();
    // Sem rede, o próprio navegador reclama do pedido que não foi.
    const daRede = /net::ERR|Failed to load resource/.test(recado.text() + url);
    if (["error", "warning"].includes(recado.type()) && !daRede) erros.push(recado.text());
  });
  const achar = (nome, papel = "button") =>
    pagina.getByRole(papel, { name: nome, exact: typeof nome === "string" });
  /** Espera a etapa passar a ouvir o toque, como a pessoa que lê antes de tocar. */
  const tocar = async (nome, papel) => {
    await achar(nome, papel).last().waitFor();
    await pagina.waitForTimeout(600);
    await achar(nome, papel).last().click();
  };
  const ver = (texto) => pagina.getByText(texto).locator("visible=true").last().waitFor();
  const naoHa = async (nome, papel) =>
    assert.equal(
      await achar(nome, papel).locator("visible=true").count(),
      0,
      `não devia haver ${nome}`,
    );
  const irPara = (rota) => pagina.goto(site + rota);
  return { contexto, pagina, erros, achar, tocar, ver, naoHa, irPara };
}

/**
 * A página nunca rola: só a lista, por dentro. Nada fora da tela na largura, e todo alvo com tamanho de
 * dedo. `rola` diz se a tela tem uma lista que pode passar da altura.
 */
async function conferirTela({ pagina }, nome, { rola = false } = {}) {
  await pagina.waitForTimeout(500);
  const { width, height } = pagina.viewportSize();
  if (telas) {
    const pasta = join(telas, `${width}x${height}`);
    mkdirSync(pasta, { recursive: true });
    await pagina.screenshot({ path: join(pasta, `${nome}.png`) });
  }
  const problemas = await pagina.evaluate((podeRolar) => {
    const achados = [];
    const { scrollWidth, scrollHeight } = document.documentElement;
    if (scrollWidth > innerWidth) achados.push("passa da largura");
    if (scrollHeight > innerHeight) achados.push("a página rola");
    const janela = [...document.querySelectorAll('[role="dialog"]')].at(-1);
    // Com uma janela aberta, o que está atrás dela não se alcança.
    for (const peca of (janela ?? document).querySelectorAll("*")) {
      const { overflowX, overflowY } = getComputedStyle(peca);
      if (!/auto|scroll/.test(overflowY)) continue;
      // Uma lista que rola para baixo corta, sem rolar a página, o que passa dela para o lado.
      if (overflowX === "hidden" && peca.scrollWidth > peca.clientWidth + 1) {
        achados.push(`corta ${peca.scrollWidth - peca.clientWidth}px do lado`);
      }
      if (podeRolar) continue;
      const sobra = peca.scrollHeight - peca.clientHeight;
      if (sobra > 1 && peca.checkVisibility()) achados.push(`rola ${sobra}px`);
    }
    const alvos = "[role=button],[role=radio],[role=checkbox],[role=switch],a[href],input";
    for (const alvo of document.querySelectorAll(alvos)) {
      const { width, height } = alvo.getBoundingClientRect();
      const texto = alvo.ariaLabel ?? alvo.textContent;
      if (width > 0 && (width < 43.5 || height < 43.5)) {
        achados.push(`alvo pequeno: ${texto} ${width}×${height}`);
      }
    }
    return achados;
  }, rola);
  assert.deepEqual(problemas, [], `${nome} em ${width}×${height}`);
}

const novoLink = (tatica) =>
  new URL(escreverLink(tatica), "http://x").href.slice("http://x".length);
/** Esperas com folga: a máquina pode estar carregada, e quem diz se demorou é o que ainda está no ar. */
const COM_FOLGA_EM_MS = 20_000;
/** O que estava preso chega, e o app faz o que faria com ele. */
const soltarTudo = async (aparelho, presas) => {
  presas.soltar();
  await pausar(aparelho, 1500);
};
const irParaAba = ({ pagina }, nome) =>
  pagina.getByText(nome, { exact: true }).locator("visible=true").last().click();
/** Como se o tempo dela tivesse passado: o próximo pedido precisa renovar. */
const vencerSessao = ({ pagina }) =>
  pagina.evaluate(() => {
    const chave = "prancheta:equipe:sessao";
    const sessao = JSON.parse(localStorage.getItem(chave));
    localStorage.setItem(chave, JSON.stringify({ ...sessao, expires_at: 1 }));
  });
const LISTA = { rola: true };
const pausar = ({ pagina }, ms) => pagina.waitForTimeout(ms);
const plantar = ({ pagina }, registros) =>
  pagina.evaluate((dados) => {
    for (const [chave, valor] of Object.entries(dados)) {
      localStorage.setItem(chave, JSON.stringify(valor));
    }
  }, registros);
const lerAparelho = ({ pagina }) => pagina.evaluate(() => ({ ...localStorage }));
const verNoTopo = ({ pagina }, nome) =>
  pagina.getByRole("heading", { name: nome }).locator("visible=true").last().waitFor();

async function entrarComo(aparelho, quem) {
  await aparelho.tocar("Entrar com o Google");
  await aparelho.pagina.getByRole("link", { name: quem }).click();
}
async function convidar(tecnico, equipe, papel) {
  const [{ id }] = await servico.api.admin("select id from prancheta.equipe where nome = $1", [
    equipe,
  ]);
  const { chave } = tecnico;
  const resposta = await fetch("http://127.0.0.1:4811/rest/v1/rpc/criar_convite", {
    method: "POST",
    headers: {
      ...{ apikey: "teste", authorization: `Bearer ${chave}` },
      ...{ "content-profile": "prancheta", "content-type": "application/json" },
    },
    body: JSON.stringify({
      p_equipe: id,
      p_papel: papel,
      p_expira_em: new Date(Date.now() + 86_400_000).toISOString(),
    }),
  });
  const corpo = await resposta.json();
  const { token } = Array.isArray(corpo) ? corpo[0] : corpo;
  return `/convite#${token}`;
}

const provas = {
  async "sem os dois valores não há seletor, nem Levar, e a lista é a de antes"() {
    servidor.publicar(semEquipe);
    const aparelho = await novoAparelho(TAMANHOS[0]);
    await aparelho.irPara("/");
    await aparelho.ver("Táticas");
    await aparelho.naoHa(/Trocar$/);
    await plantar(aparelho, { "prancheta:tatica:m1": montarTatica("m1", { nome: "Minha" }) });
    await aparelho.irPara("/levar");
    await aparelho.ver("Esta tática não está aqui");
    await aparelho.irPara("/tatica/m1");
    await aparelho.tocar(/^Opções/);
    await aparelho.ver("Arquivar");
    await aparelho.naoHa(/Levar para a equipe/);
    assert.deepEqual(aparelho.erros, []);
  },

  async "a cópia aparece antes de o código da equipe chegar"() {
    servidor.publicar(comEquipe);
    const pessoa = await servico.cadastrar("Lia Pressa");
    const aparelho = await novoAparelho(TAMANHOS[0]);
    await aparelho.contexto.route("**/sw.js", (rota) => rota.abort());
    await aparelho.irPara("/equipe");
    await entrarComo(aparelho, pessoa.nome);
    await aparelho.pagina.getByLabel("Nome da equipe").fill("Pressa");
    await aparelho.tocar("Criar equipe");
    await aparelho.ver("Quem está aqui");
    await aparelho.irPara(novoLink(montarTatica("p1", { nome: "Já estava aqui" })));
    await aparelho.tocar("Guardar");
    await aparelho.tocar(/^Pressa/);
    await aparelho.pagina.waitForURL(/\/tatica\//);
    let pediu = false;
    let soltar;
    const espera = new Promise((pronto) => (soltar = pronto));
    await aparelho.contexto.route(/\/telas-/, async (rota) => {
      pediu = true;
      await espera;
      await rota.continue().catch(() => {});
    });
    await aparelho.irPara("/");
    await aparelho.ver("Já estava aqui");
    // Nem um exemplo de relance, com o código ainda a caminho.
    assert.equal(await aparelho.pagina.getByText("Escanteio com bloqueio").count(), 0);
    await pausar(aparelho, 300);
    assert.ok(pediu, "a atualização vem em segundo plano");
    soltar();
    await pausar(aparelho, 500);
  },
};

for (const tamanho of TAMANHOS) {
  const marca = `${tamanho.width}×${tamanho.height}`;

  provas[`da primeira tática ao atleta, em ${marca}`] = async () => {
    servidor.publicar(comEquipe);
    const nomes = { tecnico: `Dani ${tamanho.width}`, atleta: `Rafa ${tamanho.width}` };
    const equipe = `Leões ${tamanho.width}`;
    const chaves = await servico.cadastrar(nomes.tecnico);
    await servico.cadastrar(nomes.atleta);

    const tecnico = await novoAparelho(tamanho);
    await tecnico.irPara("/");
    await tecnico.naoHa(/Trocar$/);
    await plantar(tecnico, {
      "prancheta:tatica:m1": montarTatica("m1", { nome: "Saída de três" }),
      "prancheta:tatica:m2": montarTatica("m2", { nome: "Lateral curto" }),
      "prancheta:treino:t1": montarTreino("t1", [montarTatica("m1", { nome: "Saída de três" })]),
    });
    await tecnico.irPara("/equipe");
    await entrarComo(tecnico, nomes.tecnico);
    await tecnico.pagina.getByLabel("Nome da equipe").fill(equipe);
    await tecnico.tocar("Criar equipe");
    await verNoTopo(tecnico, `Levar para ${equipe}`);
    await conferirTela(tecnico, "EqTrazer", LISTA);

    await tecnico.irPara("/");
    await tecnico.ver("A equipe ainda não tem táticas");
    await conferirTela(tecnico, "EqVaziaTecnico");
    await tecnico.tocar(/^Levar/);
    await verNoTopo(tecnico, `Levar para ${equipe}`);
    // A segunda gravação não chega: a rede caiu no meio.
    let gravacoes = 0;
    await tecnico.contexto.route("**/rpc/gravar_tatica", (rota) =>
      rota.request().method() === "POST" && ++gravacoes === 2 ? rota.abort() : rota.continue(),
    );
    await tecnico.tocar(/^Levar 2 táticas/);
    await tecnico.ver(/^Falt/);
    await conferirTela(tecnico, "EqLevouParte");
    await tecnico.contexto.unroute("**/rpc/gravar_tatica");
    await tecnico.tocar(/^Enviar/);
    await tecnico.ver("Pronto");
    await conferirTela(tecnico, "EqLevou");
    await tecnico.tocar("Ver táticas da equipe");
    await tecnico.ver("Saída de três");
    await tecnico.ver("Lateral curto");
    await conferirTela(tecnico, "EqTaticas", LISTA);
    assert.equal(await tecnico.pagina.getByText("Escanteio com bloqueio").count(), 0);
    await tecnico.tocar(/Trocar$/);
    await conferirTela(tecnico, "EqTrocar");
    await tecnico.tocar(/^Só neste celular/, "radio");
    await tecnico.ver("Escanteio com bloqueio");
    await tecnico.tocar("Fechar");
    await conferirTela(tecnico, "so-neste-celular", LISTA);
    await tecnico.irPara("/tatica/m2");
    await tecnico.tocar(/^Opções/);
    await conferirTela(tecnico, "opcoes-da-tatica-local", LISTA);
    await tecnico.tocar(/Levar para a equipe/);
    await tecnico.ver("Não há o que levar");
    await conferirTela(tecnico, "estado-nada-a-levar");
    await tecnico.tocar(/^Ver táticas da equipe/);
    await tecnico.ver("Lateral curto");

    const atleta = await novoAparelho(tamanho);
    await atleta.irPara(await convidar(chaves, equipe, "atleta"));
    await entrarComo(atleta, nomes.atleta);
    await atleta.tocar("Entrar na equipe");
    await atleta.ver("2 de 50");
    await atleta.pagina
      .getByText("Táticas", { exact: true })
      .locator("visible=true")
      .last()
      .click();
    await atleta.ver("Saída de três");
    await atleta.naoHa("Criar tática");
    await conferirTela(atleta, "EqTaticas-atleta", LISTA);
    await atleta.irPara("/treinos");
    await atleta.ver("Treinos");
    await atleta.naoHa("Marcar treino", "link");
    await conferirTela(atleta, "EqTreinosAtleta", LISTA);
    await atleta.irPara("/treinos/t1");
    await atleta.ver("Saída de bola");
    await conferirTela(atleta, "treino-do-atleta", LISTA);
    await atleta.irPara("/tatica/m1");
    await atleta.tocar(/^Opções/);
    await atleta.naoHa(/^Arquivar/);
    await conferirTela(atleta, "EqOpcoes-atleta", LISTA);
    await atleta.contexto.setOffline(true);
    await atleta.tocar(/Já estudei/, "switch");
    await atleta.contexto.setOffline(false);
    await atleta.irPara("/");
    await atleta.ver("Saída de três");
    await pausar(atleta, 800);

    await tecnico.irPara("/tatica/m1");
    await tecnico.tocar(/^Opções/);
    await tecnico.ver("1 de 2");
    await conferirTela(tecnico, "EqOpcoes", LISTA);
    await tecnico.tocar(/Estudaram\s*1 de 2/);
    await tecnico.ver(nomes.atleta);
    await conferirTela(tecnico, "EqQuemEstudou", LISTA);
    await tecnico.irPara("/treinos");
    await tecnico.ver("Treinos");
    await conferirTela(tecnico, "EqTreinos", LISTA);

    // Sem internet: a última leitura abre do zero, e o que não pode ser feito não se oferece.
    await atleta.irPara("/");
    await atleta.pagina.evaluate(async () => void (await navigator.serviceWorker.ready));
    await pausar(atleta, 1500);
    await atleta.contexto.setOffline(true);
    await atleta.pagina.reload();
    await atleta.ver("Saída de três");
    await atleta.ver("Sem internet. Dá para ver e treinar.");
    await conferirTela(atleta, "EqSemSinal-atleta", LISTA);
    await atleta.contexto.setOffline(false);
    await atleta.pagina.reload();
    await atleta.ver("Saída de três");
    await pausar(atleta, 1200);
    assert.equal(await atleta.pagina.getByText(/^Sem internet/).count(), 0);

    assert.deepEqual([tecnico.erros, atleta.erros], [[], []]);
  };

  provas[`equipe vazia e tática recebida por link, em ${marca}`] = async () => {
    servidor.publicar(comEquipe);
    const nomes = { tecnico: `Nara ${tamanho.width}`, atleta: `Téo ${tamanho.width}` };
    const equipe = `Associação Atlética do Bairro São João ${tamanho.width}`;
    const chaves = await servico.cadastrar(nomes.tecnico);
    await servico.cadastrar(nomes.atleta);
    const tecnico = await novoAparelho(tamanho);
    await tecnico.irPara("/equipe");
    await entrarComo(tecnico, nomes.tecnico);
    await tecnico.pagina.getByLabel("Nome da equipe").fill(equipe);
    await tecnico.tocar("Criar equipe");
    await tecnico.ver("Quem está aqui");
    await tecnico.irPara("/treinos");
    await conferirTela(tecnico, "treinos-vazios-do-tecnico", LISTA);

    const atleta = await novoAparelho(tamanho);
    await atleta.irPara(await convidar(chaves, equipe, "atleta"));
    await entrarComo(atleta, nomes.atleta);
    await atleta.tocar("Entrar na equipe");
    await atleta.ver("2 de 50");
    await atleta.irPara("/");
    await atleta.ver("Ainda não tem tática aqui");
    await conferirTela(atleta, "EqVaziaAtleta", LISTA);
    await atleta.irPara("/treinos");
    await conferirTela(atleta, "treinos-vazios-do-atleta", LISTA);

    const recebida = novoLink(montarTatica("r1", { nome: "Veio pelo link" }));
    await tecnico.irPara(recebida);
    await tecnico.tocar("Guardar");
    await tecnico.ver("Guardar onde?");
    await conferirTela(tecnico, "EqGuardarOnde");
    await tecnico.tocar(new RegExp(`^${equipe}`));
    await tecnico.pagina.waitForURL(/\/tatica\//);
    await tecnico.irPara("/");
    await tecnico.ver("Veio pelo link");
    assert.equal(
      Object.keys(await lerAparelho(tecnico)).some((c) => /^prancheta:tatica:/.test(c)),
      false,
    );

    // A que a equipe já tem abre direto. Outra, o atleta não tem onde escolher: fica no celular dele.
    await atleta.irPara(recebida);
    await atleta.pagina.waitForURL(/\/tatica\//);
    await atleta.irPara("/");
    await atleta.irPara(novoLink(montarTatica("r2", { nome: "Só para mim" })));
    await atleta.tocar("Guardar");
    await atleta.pagina.waitForURL(/\/tatica\//);
    assert.ok(Object.keys(await lerAparelho(atleta)).some((c) => /^prancheta:tatica:/.test(c)));

    // Sem sinal, a lista diz e continua ali.
    await tecnico.contexto.route("**/rest/v1/**", (rota) => rota.abort());
    await tecnico.pagina.reload();
    await tecnico.ver("Sem internet. Dá para ver e treinar; mudar, só com sinal.");
    await conferirTela(tecnico, "EqSemSinal", LISTA);
    assert.deepEqual([tecnico.erros, atleta.erros], [[], []]);
  };

  provas[`tática com vídeo: a equipe fica com a orientação, e quem leva sabe, em ${marca}`] =
    async () => {
      servidor.publicar(comEquipe);
      const nome = `Vera ${tamanho.width}`;
      const equipe = `Vídeo ${tamanho.width}`;
      await servico.cadastrar(nome);
      const videos = [{ url: "https://youtu.be/dQw4w9WgXcQ", nome: "Final" }];
      const texto = "Sem pressa.\nEspere o D.";
      const minha = { ...montarTatica("v1", { nome: "Com vídeo" }), texto, videos };
      const pessoa = await novoAparelho(tamanho);
      await pessoa.irPara("/");
      await plantar(pessoa, { "prancheta:tatica:v1": minha });
      await pessoa.irPara("/equipe");
      await entrarComo(pessoa, nome);
      await pessoa.pagina.getByLabel("Nome da equipe").fill(equipe);
      await pessoa.tocar("Criar equipe");
      await verNoTopo(pessoa, `Levar para ${equipe}`);
      await pessoa.ver(/Os vídeos ainda não vão: eles ficam só neste celular\./);
      await conferirTela(pessoa, "levar-com-video", LISTA);
      // O banco recusaria a tática inteira por causa do campo que não conhece.
      await pessoa.tocar("Levar 1 tática");
      await pessoa.ver("Pronto, a equipe já vê");
      await pessoa.tocar("Ver táticas da equipe");
      await pessoa.ver("Com vídeo");
      const daMinha = JSON.parse((await lerAparelho(pessoa))["prancheta:tatica:v1"]);
      assert.deepEqual(daMinha.videos, videos);

      const outra = { ...minha, id: "v2", nome: "Outra com vídeo" };
      await pessoa.irPara(novoLink(outra));
      await pessoa.tocar("Guardar");
      await pessoa.ver("A equipe toda vê, mas sem os vídeos");
      await conferirTela(pessoa, "guardar-onde-com-video");
      await pessoa.tocar(new RegExp(`^${equipe}`));
      await pessoa.pagina.waitForURL(/\/tatica\//);
      await pessoa.naoHa(/vídeo/i);
      await pessoa.tocar(/^Dicas/);
      await pessoa.ver("Espere o D.");
      await conferirTela(pessoa, "dicas-na-equipe");
      await pessoa.tocar("Mudar orientação");
      await pessoa.ver("Orientação para a equipe");
      await pessoa.naoHa(/vídeo/i);
      await conferirTela(pessoa, "detalhes-na-equipe");
      assert.deepEqual(pessoa.erros, []);
    };

  provas[`mudar a mesma tática e ficar sem internet, em ${marca}`] = async () => {
    servidor.publicar(comEquipe);
    const nomes = { tecnico: `Bia ${tamanho.width}`, editor: `Gil ${tamanho.width}` };
    const equipe = `Tigres ${tamanho.width}`;
    const chaves = await servico.cadastrar(nomes.tecnico);
    const chavesDoEditor = await servico.cadastrar(nomes.editor);
    const tecnico = await novoAparelho(tamanho);
    await tecnico.irPara("/equipe");
    await entrarComo(tecnico, nomes.tecnico);
    await tecnico.pagina.getByLabel("Nome da equipe").fill(equipe);
    await tecnico.tocar("Criar equipe");
    await tecnico.ver("Quem está aqui");

    const editor = await novoAparelho(tamanho);
    await editor.irPara(await convidar(chaves, equipe, "editor"));
    await entrarComo(editor, nomes.editor);
    await editor.tocar("Entrar na equipe");
    await editor.ver("2 de 50");

    // Com a rede boa, uma tática e um treino da equipe.
    await tecnico.irPara("/");
    await tecnico.ver("A equipe ainda não tem táticas");
    const [{ id }] = await servico.api.admin("select id from prancheta.equipe where nome = $1", [
      equipe,
    ]);
    const gravar = (quem, funcao, registro, revisao = null) =>
      fetch(`http://127.0.0.1:4811/rest/v1/rpc/gravar_${funcao}`, {
        method: "POST",
        headers: {
          ...{ apikey: "teste", authorization: `Bearer ${quem.chave}` },
          ...{ "content-profile": "prancheta", "content-type": "application/json" },
        },
        body: JSON.stringify({ p_equipe: id, [`p_${funcao}`]: registro, p_revisao: revisao }),
      }).then(async (resposta) => {
        assert.equal(resposta.status, 200, await resposta.clone().text());
        return resposta.json();
      });
    const tatica = montarTatica("e1", { nome: "Pressão alta" });
    const treino = montarTreino("e2", [tatica]);
    const deTatica = await gravar(chaves, "tatica", tatica);
    const deTreino = await gravar(chaves, "treino", treino);

    // Sem internet no meio da edição: a mudança espera e aparece como pendente.
    await editor.irPara("/tatica/e1/detalhes");
    await editor.pagina.getByLabel("Nome", { exact: true }).fill("Pressão no goleiro");
    await editor.contexto.setOffline(true);
    await editor.tocar("Salvar tática");
    await editor.ver("Sem internet para salvar");
    await conferirTela(editor, "EqEditorSemSinal");
    await editor.tocar("Deixar para depois");
    await editor.ver("Você mudou Pressão no goleiro");
    await conferirTela(editor, "EqPendente", LISTA);

    // Alguém muda a mesma antes de a rede voltar.
    await gravar(chaves, "tatica", { ...tatica, nome: "Pressão da Bia" }, deTatica);
    await editor.contexto.setOffline(false);
    await editor.tocar(/^Você mudou Pressão no goleiro/);
    await editor.ver("Bia mudou esta tática");
    await conferirTela(editor, "EqMudou");
    await editor.tocar("Guardar a minha como cópia");
    await editor.ver("Pressão no goleiro (cópia)");
    await editor.irPara("/");
    await editor.ver("Pressão da Bia");
    await editor.ver("Pressão no goleiro (cópia)");

    await editor.irPara("/treinos/e2/editar");
    await editor.pagina.getByLabel("Foco do treino").last().fill("Foco do Gil");
    await gravar(chaves, "treino", { ...treino, foco: "Foco da Bia" }, deTreino);
    await editor.tocar("Salvar treino");
    await editor.ver("Bia mudou este treino");
    await conferirTela(editor, "EqMudouTreino");
    await editor.tocar("Trocar pela minha");
    await editor.ver("Foco do Gil");
    await editor.irPara("/treinos/e2/editar");
    await editor.pagina.getByLabel("Foco do treino").last().fill("Foco novo do Gil");
    await tecnico.irPara("/treinos/e2");
    await tecnico.tocar(/^Opções/);
    await tecnico.tocar(/^Cancelar treino/);
    await tecnico.ver("Cancelado");
    await editor.tocar("Salvar treino");
    await editor.ver("Bia cancelou este treino");
    await conferirTela(editor, "EqMudouCancelado");
    await editor.tocar("Ver a versão salva");

    // Um rascunho deixado no meio, sem salvar: fechar o app não perde.
    await editor.irPara("/tatica/e1/detalhes");
    await editor.pagina.getByLabel("Nome", { exact: true }).fill("Pressão pela metade");
    await pausar(editor, 1500);
    await editor.irPara("/");
    await editor.ver("Você estava mudando Pressão pela metade");
    await conferirTela(editor, "estado-rascunho-pela-metade", LISTA);

    // Quem volta a editar escolhe entre a dela e a da equipe; descartar pergunta de novo.
    await editor.irPara("/tatica/e1/detalhes");
    await editor.ver("Você tem uma mudança que a equipe não viu");
    await conferirTela(editor, "estado-retomar-rascunho");
    await editor.tocar("Descartar a minha");
    await editor.ver("Descartar a sua mudança?");
    await conferirTela(editor, "estado-descartar-rascunho");
    await editor.tocar("Voltar");
    await editor.tocar("Continuar a minha");
    assert.equal(
      await editor.pagina.getByLabel("Nome", { exact: true }).inputValue(),
      "Pressão pela metade",
    );
    await editor.irPara("/");
    await editor.ver("Você estava mudando Pressão pela metade");

    // O banco recusa a sessão dele: o que falta enviar espera, e está lá quando ele entra de novo.
    servico.api.encerrarSessao(chavesDoEditor.chave);
    await editor.pagina.reload();
    await editor.ver("Entre de novo");
    await editor.ver(/A equipe ainda não viu: Pressão pela metade/);
    await conferirTela(editor, "estado-entre-de-novo-com-pendente");
    servico.api.abrirSessao(chavesDoEditor);
    await editor.tocar("Entrar");
    await entrarComo(editor, nomes.editor);
    await editor.ver("Quem está aqui");
    await editor.irPara("/");
    await editor.ver("Você estava mudando Pressão pela metade");

    // Tirado da equipe: nada dela fica, e o que não foi enviado passa para o celular.
    await servico.api.admin(
      `delete from prancheta.membro where equipe_id = $1 and papel = 'editor'`,
      [id],
    );
    await editor.pagina.reload();
    await editor.ver(`Você não está mais em ${equipe}`);
    await conferirTela(editor, "EqTiraram");
    await editor.tocar(/^Ver minhas táticas/);
    await editor.ver("Pressão pela metade");
    const guardado = Object.keys(await lerAparelho(editor));
    assert.deepEqual(
      guardado.filter((chave) => chave.includes(id)),
      [],
      "nada da equipe fica",
    );

    assert.deepEqual([tecnico.erros, editor.erros], [[], []]);
  };
}

for (const tamanho of TAMANHOS) {
  const marca = `${tamanho.width}×${tamanho.height}`;

  provas[`duas contas no mesmo aparelho, uma aba para cada, em ${marca}`] = async () => {
    servidor.publicar(comEquipe);
    const nomes = { dani: `Dona ${tamanho.width}`, edi: `Edi ${tamanho.width}` };
    const equipe = `Duas contas ${tamanho.width}`;
    const chaves = await servico.cadastrar(nomes.dani);
    await servico.cadastrar(nomes.edi);
    const aba1 = await novoAparelho(tamanho);
    await aba1.irPara("/equipe");
    await entrarComo(aba1, nomes.dani);
    await aba1.pagina.getByLabel("Nome da equipe").fill(equipe);
    await aba1.tocar("Criar equipe");
    await aba1.ver("Quem está aqui");
    const comprido = "Saída de pressão com goleiro linha ".repeat(3).trim();
    await plantar(aba1, {
      "prancheta:tatica:c1": montarTatica("c1", { nome: "Da equipe" }),
      "prancheta:tatica:c2": montarTatica("c2", { nome: comprido }),
    });
    await aba1.irPara("/levar");
    await aba1.tocar(/^Levar 2 táticas/);
    await aba1.ver(/passa de 80 letras\. Encurte e tente de novo/);
    await conferirTela(aba1, "EqNomeComprido");
    await aba1.tocar("Encurtar o nome");
    await aba1.pagina.waitForURL(/\/tatica\/c2\/detalhes/);

    // A do celular e a da equipe têm o mesmo id: vale a de onde a pessoa está.
    await aba1.irPara("/");
    await aba1.tocar(/Trocar$/);
    await aba1.tocar(new RegExp(`^${equipe}`), "radio");
    await aba1.ver("Da equipe");
    await aba1.irPara("/tatica/c1/detalhes");
    const nome = aba1.pagina.getByLabel("Nome", { exact: true });
    await nome.waitFor();
    const convite = await convidar(chaves, equipe, "editor");
    const aba2 = await outraAba(aba1);
    await aba2.irPara("/equipe");
    await aba2.tocar("Sua conta");
    await aba2.tocar(/^Sair da conta/);
    await aba2.irPara(convite);
    await entrarComo(aba2, nomes.edi);
    await aba2.tocar("Entrar na equipe");
    await aba2.ver("2 de 50");

    await nome.fill("O que a Dona fez");
    await pausar(aba1, 800);
    await aba1.tocar("Salvar tática");
    await aba1.ver("Outra pessoa entrou neste celular");
    await conferirTela(aba1, "EqOutraConta");
    await aba1.tocar("Guardar só neste celular");
    await pausar(aba1, 800);
    await aba2.irPara("/");
    await aba2.ver("Da equipe");
    assert.equal(await aba2.pagina.getByText(/^Você (estava|mudou|criou)/).count(), 0);
    const [{ quantas }] = await servico.api.admin(
      "select count(*)::int as quantas from prancheta.tatica t where to_jsonb(t)::text like '%O que a Dona fez%'",
    );
    assert.equal(quantas, 0, "nada sobe em nome de quem entrou");
    assert.ok(JSON.stringify(await lerAparelho(aba1)).includes("O que a Dona fez"));
    assert.deepEqual(aba1.erros, []);
  };

  provas[`nome comprido sem espaço não alarga a tela, e o que não coube diz, em ${marca}`] =
    async () => {
      servidor.publicar(comEquipe);
      const sem = (letra, quantas) => letra.repeat(quantas);
      const pessoa = await servico.cadastrar(`Iara ${tamanho.width}`);
      const equipe = `${sem("W", 70)}${tamanho.width}`;
      const aparelho = await novoAparelho(tamanho);
      await aparelho.irPara("/equipe");
      await entrarComo(aparelho, pessoa.nome);
      await aparelho.pagina.getByLabel("Nome da equipe").fill(equipe);
      await aparelho.tocar("Criar equipe");
      await aparelho.ver("Quem está aqui");
      await plantar(aparelho, {
        "prancheta:tatica:w1": montarTatica("w1", { nome: sem("M", 80) }),
        "prancheta:tatica:w2": montarTatica("w2", { nome: sem("W", 90) }),
      });
      await aparelho.irPara("/levar");
      await conferirTela(aparelho, "levar-nome-sem-espaco", LISTA);
      await aparelho.tocar(/^Levar 2 táticas/);
      await aparelho.ver("Faltou 1 de 2");
      await conferirTela(aparelho, "levou-nome-sem-espaco", LISTA);

      await aparelho.irPara("/tatica/w1/detalhes");
      await aparelho.pagina.getByLabel("Nome", { exact: true }).fill(sem("Q", 80));
      await aparelho.contexto.setOffline(true);
      await aparelho.tocar("Salvar tática");
      await aparelho.ver("Sem internet para salvar");
      await aparelho.tocar("Deixar para depois");
      await aparelho.ver(/^Você mudou Q/);
      await conferirTela(aparelho, "pendente-nome-sem-espaco", LISTA);
      await aparelho.contexto.setOffline(false);
      await aparelho.irPara("/equipe");
      await aparelho.tocar("Sua conta");
      await aparelho.tocar("Sair da conta");
      await aparelho.ver(/^Você mudou Q/);
      await conferirTela(aparelho, "sair-nome-sem-espaco", LISTA);

      await servico.api.admin("delete from prancheta.equipe where nome = $1", [equipe]);
      await aparelho.contexto.addInitScript(() => {
        const guardar = Storage.prototype.setItem;
        Storage.prototype.setItem = function (chave, valor) {
          if (chave.startsWith("prancheta:tatica:") && !window.coube) {
            throw new DOMException("cheio", "QuotaExceededError");
          }
          return guardar.call(this, chave, valor);
        };
      });
      await aparelho.irPara("/");
      await aparelho.ver("Falta espaço neste celular");
      await conferirTela(aparelho, "EqNaoCoube", LISTA);
      await aparelho.tocar("Tentar de novo");
      await aparelho.ver(/^O aparelho não guardou/);
      await aparelho.pagina.evaluate(() => void (window.coube = true));
      await aparelho.tocar("Tentar de novo");
      await aparelho.ver(/ficou aqui: Q/);
      assert.deepEqual(aparelho.erros, []);
    };

  provas[`sair da conta com as respostas demorando não traz a equipe de volta, em ${marca}`] =
    async () => {
      servidor.publicar(comEquipe);
      const pessoa = await servico.cadastrar(`Lia ${tamanho.width}`);
      const equipe = `Demora ${tamanho.width}`;
      const aparelho = await novoAparelho(tamanho);
      await aparelho.irPara("/equipe");
      await entrarComo(aparelho, pessoa.nome);
      await aparelho.pagina.getByLabel("Nome da equipe").fill(equipe);
      await aparelho.tocar("Criar equipe");
      await aparelho.ver("Quem está aqui");
      aparelho.contexto.setDefaultTimeout(COM_FOLGA_EM_MS);
      const daConta = async () =>
        Object.keys(await lerAparelho(aparelho)).filter((chave) =>
          chave.startsWith("prancheta:equipe:"),
        );
      // A aba Equipe abre logo, com a leitura da lista ainda no ar. O aviso da saída também demora.
      const presas = servico.segurar(/(ler_taticas|logout)$/);
      try {
        await irParaAba(aparelho, "Táticas");
        await aparelho.ver(new RegExp(`^${equipe}`));
        await irParaAba(aparelho, "Equipe");
        await aparelho.tocar("Sua conta");
        await aparelho.tocar("Sair da conta");
        await aparelho.achar("Entrar com o Google").waitFor();
        assert.deepEqual(await daConta(), []);
        // Ela saiu sem esperar por nenhuma das duas, e as duas ainda vão chegar.
        const noAr = presas.noAr().map((endereco) => endereco.split("/").at(-1));
        assert.deepEqual(new Set(noAr), new Set(["ler_taticas", "logout"]));
        await soltarTudo(aparelho, presas);
        assert.deepEqual(await daConta(), []);
        await aparelho.naoHa("Entre de novo", "heading");
        await irParaAba(aparelho, "Táticas");
        await aparelho.ver("Escanteio com bloqueio");
        await aparelho.naoHa(/Trocar$/);
        assert.equal(await aparelho.pagina.getByText(/não vale mais/).count(), 0);
        assert.deepEqual(await daConta(), []);
        assert.deepEqual(aparelho.erros, []);
      } finally {
        presas.soltar();
      }
    };

  provas[`fechar o app no meio de sair não cala a recusa que vem depois, em ${marca}`] =
    async () => {
      servidor.publicar(comEquipe);
      const pessoa = await servico.cadastrar(`Caio ${tamanho.width}`);
      const aparelho = await novoAparelho(tamanho);
      aparelho.contexto.setDefaultTimeout(COM_FOLGA_EM_MS);
      await aparelho.irPara("/equipe");
      await entrarComo(aparelho, pessoa.nome);
      await aparelho.pagina.getByLabel("Nome da equipe").fill(`Meio ${tamanho.width}`);
      await aparelho.tocar("Criar equipe");
      await aparelho.ver("Quem está aqui");
      await aparelho.irPara(novoLink(montarTatica("s1", { nome: "Já é da equipe" })));
      await aparelho.tocar("Guardar");
      await aparelho.tocar(/^Meio/);
      await aparelho.pagina.waitForURL(/\/tatica\/.+/);
      const id = aparelho.pagina.url().split("/tatica/")[1];
      await aparelho.irPara("/equipe");
      await aparelho.tocar("Sua conta");
      await vencerSessao(aparelho);
      const presas = servico.segurar(/token$/);
      let reaberto;
      try {
        await aparelho.tocar("Sair da conta");
        await pausar(aparelho, 500);
        assert.equal(presas.noAr().length, 1, "sair espera a sessão se renovar");
        reaberto = await outraAba(aparelho);
        await aparelho.pagina.close();
      } finally {
        presas.soltar();
      }

      // A pessoa segue dentro: a sessão se renova e o que ela tem na equipe abre.
      servico.renovar(true);
      await reaberto.irPara("/");
      await reaberto.ver("Já é da equipe");
      await reaberto.irPara(`/tatica/${id}/detalhes`);
      await reaberto.pagina.getByLabel("Nome", { exact: true }).fill("Mudei depois");
      await pausar(reaberto, 1500);
      await vencerSessao(reaberto);
      servico.renovar(false);
      await reaberto.irPara("/");
      await reaberto.ver("Entre de novo");
      await reaberto.ver(/A equipe ainda não viu: Mudei depois/);
      const guardadas = Object.keys(await lerAparelho(reaberto));
      assert.ok(!guardadas.some((chave) => chave.startsWith("prancheta:tatica:")));
      assert.ok(guardadas.some((chave) => chave.startsWith("prancheta:equipe:rascunho:")));
      assert.deepEqual(reaberto.erros, []);
    };

  provas[`criar outra equipe com a lista ainda no ar deixa a pessoa nela, em ${marca}`] =
    async () => {
      servidor.publicar(comEquipe);
      const pessoa = await servico.cadastrar(`Ivo ${tamanho.width}`);
      const [primeira, segunda] = [`Uma ${tamanho.width}`, `Outra ${tamanho.width}`];
      const aparelho = await novoAparelho(tamanho);
      await aparelho.irPara("/equipe");
      await entrarComo(aparelho, pessoa.nome);
      await aparelho.pagina.getByLabel("Nome da equipe").fill(primeira);
      await aparelho.tocar("Criar equipe");
      await aparelho.ver("Quem está aqui");
      aparelho.contexto.setDefaultTimeout(COM_FOLGA_EM_MS);
      const presas = servico.segurar(/ler_taticas$/);
      try {
        await irParaAba(aparelho, "Táticas");
        await aparelho.ver(new RegExp(`^${primeira}`));
        await irParaAba(aparelho, "Equipe");
        await aparelho.tocar(/Trocar$/);
        await aparelho.tocar("Criar outra equipe");
        await aparelho.pagina.getByLabel("Nome da equipe").last().fill(segunda);
        await aparelho.tocar("Criar equipe");
        await aparelho
          .achar(new RegExp(`${segunda}.*Trocar$`))
          .last()
          .waitFor();
        assert.ok(presas.noAr().length > 0, "a leitura de antes ainda vai chegar");
        await soltarTudo(aparelho, presas);
        await irParaAba(aparelho, "Táticas");
        await aparelho
          .achar(new RegExp(`${segunda}.*Trocar$`))
          .last()
          .waitFor();
        await aparelho.ver("A equipe ainda não tem táticas");
        assert.equal(await aparelho.pagina.getByText(/Você não está mais em/).count(), 0);
        assert.deepEqual(aparelho.erros, []);
      } finally {
        presas.soltar();
      }
    };

  provas[`o código da equipe que não chega não esconde nada, em ${marca}`] = async () => {
    servidor.publicar(comEquipe);
    const pessoa = await servico.cadastrar(`Ravi ${tamanho.width}`);
    const aparelho = await novoAparelho(tamanho);
    await aparelho.contexto.route("**/sw.js", (rota) => rota.abort());
    const pedidos = [];
    aparelho.pagina.on("request", (pedido) => pedidos.push(pedido.url()));
    const daEquipe = /\/daEquipe-/;
    await aparelho.irPara("/");
    await aparelho.ver("Escanteio com bloqueio");
    await aparelho.irPara("/treinos");
    await pausar(aparelho, 800);
    assert.ok(!pedidos.some((url) => daEquipe.test(url)), "sem equipe, nem se pede");

    await aparelho.irPara("/equipe");
    await entrarComo(aparelho, pessoa.nome);
    await aparelho.pagina.getByLabel("Nome da equipe").fill(`Sem parte ${tamanho.width}`);
    await aparelho.tocar("Criar equipe");
    await aparelho.ver("Quem está aqui");
    await aparelho.irPara(novoLink(montarTatica("f1", { nome: "Já é da equipe" })));
    await aparelho.tocar("Guardar");
    await aparelho.tocar(/^Sem parte/);
    await aparelho.pagina.waitForURL(/\/tatica\/.+/);
    const id = aparelho.pagina.url().split("/tatica/")[1];
    await aparelho.irPara(`/tatica/${id}/detalhes`);
    await aparelho.pagina.getByLabel("Nome", { exact: true }).fill("Mudei e não enviei");
    await pausar(aparelho, 800);
    const doAparelho = async () =>
      Object.entries(await lerAparelho(aparelho)).filter(([chave]) =>
        /rascunho|minhas/.test(chave),
      );
    const antes = await doAparelho();
    assert.equal(antes.length, 2);

    // O código que fala com o banco não veio, com o site no ar: não é a internet.
    const queFala = /\/telas-/;
    const semResposta = (rota) => rota.abort();
    for (const [falhar, titulo] of [
      [(rota) => rota.fulfill({ status: 404 }), "Faltou baixar uma parte do app"],
      [semResposta, "Sem internet para salvar"],
    ]) {
      await aparelho.contexto.route(queFala, falhar);
      if (falhar === semResposta) await aparelho.contexto.route(`${site}/`, semResposta);
      await aparelho.irPara(`/tatica/${id}/detalhes`);
      await aparelho.tocar("Continuar a minha");
      await aparelho.pagina.getByLabel("Nome", { exact: true }).fill("Mudei e não enviei");
      await aparelho.tocar("Salvar tática");
      await aparelho.ver(titulo);
      if (falhar !== semResposta) await conferirTela(aparelho, "estado-faltou-parte-ao-salvar");
      if (falhar !== semResposta) {
        await aparelho.irPara("/");
        await aparelho.ver(/^Não deu para atualizar\. Se continuar assim/);
        await conferirTela(aparelho, "estado-faltou-parte-na-faixa", LISTA);
        for (const rota of ["/levar", "/equipe"]) {
          await aparelho.irPara(rota);
          await aparelho.ver(/^Faltou baixar uma parte do app\. Confira o sinal/);
        }
        await conferirTela(aparelho, "estado-nao-abriu");
      }
      await aparelho.contexto.unroute(queFala);
      await aparelho.contexto.unroute(`${site}/`);
    }
    await aparelho.irPara("/");
    await aparelho.ver("Você mudou Mudei e não enviei");
    const depois = await doAparelho();
    assert.equal(depois.length, 2);

    await aparelho.contexto.route(daEquipe, (rota) => rota.abort());
    for (const rota of ["/treinos", `/tatica/${id}/detalhes`, "/"]) {
      await aparelho.irPara(rota);
      await aparelho.ver("A equipe não abriu");
    }
    await conferirTela(aparelho, "estado-faltou-parte", LISTA);
    assert.equal(await aparelho.pagina.getByText("Escanteio com bloqueio").count(), 0);
    assert.deepEqual(await doAparelho(), depois);
    await aparelho.contexto.unroute(daEquipe);
    await aparelho.tocar("Tentar de novo");
    await aparelho.ver("Você mudou Mudei e não enviei");
    await aparelho.ver("Já é da equipe");
  };
}

const caiu = [];
for (const [nome, provar] of Object.entries(provas)) {
  if (process.env.SO && !nome.includes(process.env.SO)) continue;
  try {
    await provar();
    console.log(`ok  ${nome}`);
  } catch (erro) {
    caiu.push(nome);
    console.log(`NÃO ${nome}\n${erro.stack}`);
    for (const [i, contexto] of navegador.contexts().entries()) {
      const [pagina] = contexto.pages();
      if (telas)
        await pagina
          .screenshot({ path: join(telas, `caiu-${caiu.length}-${i}.png`) })
          .catch(() => {});
    }
  }
  for (const contexto of navegador.contexts()) await contexto.close();
}
await navegador.close();
await servidor.parar();
await servico.parar();
process.exitCode = caiu.length > 0 ? 1 : 0;
