// Prova no navegador o caminho da equipe, contra um login e uma API falsos nesta máquina: criar,
// convidar, abrir o link em outro aparelho, entrar e aparecer na lista. Fora do portão, porque o
// Playwright não é dependência do projeto. Como rodar: docs/adr/0008-entrar-com-o-google.md.
//   node tests/navegador/provar-equipe.mjs <exportação sem a equipe> <com a equipe> [pasta das telas]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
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
/** O que é da pessoa e não da conta: tem de estar igual depois de sair. */
const DA_PESSOA = {
  "prancheta:posicao": '"P"',
  "prancheta:estudo:exemplo": '"minha marca"',
  "prancheta:tatica:minha": '"minha tática"',
  "prancheta:treino:meu": '"meu treino"',
};
const CODIGO = /[0-9a-f]{64}/;

const servidor = await subirServidor(4703);
const site = servidor.endereco;
const servico = await subirServicoFalso(4811, site);
const navegador = await chromium.launch();

async function novoAparelho(tamanho) {
  const contexto = await navegador.newContext({
    viewport: tamanho,
    locale: "pt-BR",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  contexto.setDefaultTimeout(8000);
  return abrirAba(contexto);
}

async function abrirAba(contexto) {
  const pagina = await contexto.newPage();
  const erros = [];
  const enderecos = [];
  pagina.on("pageerror", (erro) => erros.push(erro.message));
  pagina.on("console", (recado) => {
    if (["error", "warning"].includes(recado.type())) erros.push(recado.text());
  });
  pagina.on("request", (pedido) => enderecos.push(pedido.url()));
  const botao = (nome, exact = true) => pagina.getByRole("button", { name: nome, exact });
  /** Espera a etapa passar a ouvir o toque, como a pessoa que lê antes de tocar. */
  const tocar = async (nome, exact) => {
    await botao(nome, exact).last().waitFor();
    await pagina.waitForTimeout(600);
    await botao(nome, exact).last().click();
  };
  const ver = (texto) => pagina.getByText(texto).last().waitFor();
  return { contexto, pagina, erros, enderecos, botao, tocar, ver };
}

/** Nada fora da tela nem rolando, menos a lista de pessoas; e todo alvo com tamanho de dedo. */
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
    for (const peca of document.querySelectorAll("*")) {
      const rola = /auto|scroll/.test(getComputedStyle(peca).overflowY);
      const sobra = peca.scrollHeight - peca.clientHeight;
      const ehLista = peca.dataset.testid === "lista-de-pessoas";
      if (rola && !ehLista && sobra > 1) achados.push(`rola ${sobra}px`);
    }
    if (document.documentElement.scrollWidth > innerWidth) achados.push("passa da largura");
    for (const alvo of document.querySelectorAll("[role=button],[role=radio],a[href],input")) {
      const { width, height } = alvo.getBoundingClientRect();
      const texto = alvo.ariaLabel ?? alvo.textContent;
      if (width > 0 && (width < 43.5 || height < 43.5)) achados.push(`alvo pequeno: ${texto}`);
    }
    return achados;
  });
  assert.deepEqual(problemas, [], `${nome} em ${width}×${height}`);
}

const entrarComo = async ({ pagina, tocar }, quem) => {
  await tocar("Entrar com o Google");
  await pagina.getByRole("link", { name: quem }).click();
};
const lerAparelho = ({ pagina }) => pagina.evaluate(() => ({ ...localStorage }));
/** Desistir no Google não é erro: nenhum aviso ao voltar. */
const conferirSemErro = async ({ pagina }) =>
  assert.equal(await pagina.getByText(/Não deu|Sem internet/).count(), 0);
const naRota = ({ pagina }, rota) => assert.equal(pagina.url(), site + rota);

async function criarEConvidar(aparelho, equipe, papel) {
  const { pagina, tocar, ver } = aparelho;
  await pagina.getByLabel("Nome da equipe").fill(equipe);
  await tocar("Criar equipe");
  await ver("Quem está aqui");
  return convidar(aparelho, papel);
}

async function convidar({ pagina, tocar, ver }, papel) {
  await tocar("Convidar");
  await pagina.waitForTimeout(600);
  if (papel) await pagina.getByRole("radio", { name: papel }).click();
  await tocar("Criar link");
  await ver("Link pronto");
  await tocar("Copiar link");
  await ver("Link copiado");
  return pagina.evaluate(() => navigator.clipboard.readText());
}

/** Nem o código do convite nem o do Google sobram em lugar nenhum por onde passaram. */
async function conferirSegredos({ pagina, enderecos }) {
  const guardados = await pagina.evaluate(async () => {
    const urls = [];
    for (const nome of await caches.keys()) {
      for (const { url } of await (await caches.open(nome)).keys()) urls.push(url);
    }
    return urls;
  });
  const doBanco = guardados.filter((url) => /4811|code=|#|supabase/.test(url) || CODIGO.test(url));
  assert.deepEqual(doBanco, [], "o que não pode ficar no cache");
  // O navegador não manda o que vem depois de `#`: ali o código é só o do próprio link aberto.
  assert.deepEqual(
    enderecos.filter((url) => CODIGO.test(url.split("#")[0])),
    [],
    "código do convite num endereço",
  );
  assert.deepEqual(servico.acharVazamentos(), [], "código do convite no Google ou na API");
}

const provas = {
  async "sem os dois valores, o app é o de antes"() {
    servidor.publicar(semEquipe);
    const codigos = readdirSync(semEquipe, { recursive: true }).filter((n) => n.endsWith(".js"));
    const comBanco = codigos.filter((nome) =>
      /exchangeCodeForSession|PostgrestClient/.test(readFileSync(join(semEquipe, nome), "utf8")),
    );
    assert.deepEqual(comBanco, [], "código do banco na exportação");
    const aparelho = await novoAparelho(TAMANHOS[0]);
    const { pagina, erros, enderecos } = aparelho;
    await pagina.goto(`${site}/`);
    await aparelho.ver("Táticas");
    assert.equal(await pagina.getByText("Equipe", { exact: true }).count(), 0);
    for (const rota of ["/equipe", `/convite#${"a".repeat(64)}`]) {
      await pagina.goto(`${site}/instalar`);
      await pagina.goto(site + rota);
      await aparelho.ver("Esta tática não está aqui");
      assert.equal(await pagina.getByText("Google").count(), 0);
    }
    // De quando esteve ligada: o que era da conta sai na abertura, e só isso.
    const daConta = { "prancheta:equipe:sessao": "{}", "prancheta:equipe:escolhida": "x" };
    await pagina.evaluate((dados) => Object.assign(localStorage, dados), {
      ...DA_PESSOA,
      ...daConta,
    });
    await pagina.goto(`${site}/`);
    await aparelho.ver("Táticas");
    await pagina.waitForFunction(() => !Object.keys(localStorage).some((c) => /equipe/.test(c)));
    assert.deepEqual(await lerAparelho(aparelho), DA_PESSOA);
    assert.deepEqual(erros, []);
    assert.deepEqual(
      enderecos.filter((url) => !url.startsWith(site)),
      [],
    );
  },

  async "a abertura não baixa o código da equipe"() {
    servidor.publicar(comEquipe);
    const { pagina, enderecos, ver } = await novoAparelho(TAMANHOS[0]);
    await pagina.route("**/sw.js", (rota) => rota.abort());
    await pagina.goto(`${site}/`);
    await ver("Equipe");
    const baixou = () => enderecos.filter((url) => /\/telas-/.test(url)).length;
    assert.equal(baixou(), 0);
    await pagina.getByText("Equipe", { exact: true }).click();
    await ver("Todo mundo vendo a mesma tática");
    assert.equal(baixou(), 1);
  },

  async "sem sinal: diz, e tentar de novo resolve"() {
    servidor.publicar(comEquipe);
    const aparelho = await novoAparelho(TAMANHOS[1]);
    const { pagina, contexto, tocar, ver } = aparelho;
    let cortar = true;
    await contexto.route("**/sw.js", (rota) => rota.abort());
    await contexto.route(/\/telas-/, (rota) => (cortar ? rota.abort() : rota.continue()));
    await pagina.goto(`${site}/equipe`);
    await ver("Não abriu");
    await conferirTela(aparelho, "estado-nao-abriu");
    cortar = false;
    await tocar("Tentar de novo");
    await ver("Todo mundo vendo a mesma tática");

    await contexto.setOffline(true);
    await tocar("Entrar com o Google");
    await ver("Sem internet");
    naRota(aparelho, "/equipe");
    await conferirTela(aparelho, "estado-entrar-sem-internet");
    await contexto.setOffline(false);
    await entrarComo(aparelho, "Vivi Sinal");
    await ver("Oi, Vivi");
    await contexto.route("**/rest/v1/**", (rota) => rota.abort());
    await pagina.reload();
    await ver("Sem internet");
    await conferirTela(aparelho, "EqFalha");
    await contexto.unroute("**/rest/v1/**");
    await tocar("Tentar de novo");
    await ver("Oi, Vivi");
  },

  async "sessão que caiu volta para entrar, e apaga o que era da conta"() {
    servidor.publicar(comEquipe);
    const aparelho = await novoAparelho(TAMANHOS[1]);
    await aparelho.pagina.goto(`${site}/equipe`);
    await entrarComo(aparelho, "Caio Caiu");
    await aparelho.ver("Oi, Caio");
    servico.api.encerrarSessao(caiu.chave);
    await aparelho.pagina.reload();
    await aparelho.ver("Entre de novo");
    await conferirTela(aparelho, "EqEntreDeNovo");
    assert.deepEqual(await lerAparelho(aparelho), {});
  },

  async "sessão recusada com um convite aberto: o Google aparece, e o convite espera"() {
    servidor.publicar(comEquipe);
    const [cria, some, cai, volta] = ["Lu Convida", "Ari Some", "Edi Cai", "Noa Volta"];
    await servico.cadastrar(cria);
    await servico.cadastrar(volta);
    const chaves = [await servico.cadastrar(some), await servico.cadastrar(cai)];
    const tecnico = await novoAparelho(TAMANHOS[1]);
    await tecnico.pagina.goto(`${site}/equipe`);
    await entrarComo(tecnico, cria);
    const link = await criarEConvidar(tecnico, "Espera");

    // Recusada já ao abrir o link.
    const aparelho = await novoAparelho(TAMANHOS[1]);
    const { pagina, tocar, ver } = aparelho;
    await pagina.goto(`${site}/equipe`);
    await entrarComo(aparelho, some);
    await ver("Oi, Ari");
    servico.api.encerrarSessao(chaves[0].chave);
    await pagina.goto(link);
    await ver("Entre de novo");
    await ver("chamou você para Espera");
    await conferirTela(aparelho, "estado-convite-entre-de-novo");
    assert.deepEqual(Object.keys(await lerAparelho(aparelho)), ["prancheta:equipe:convite"]);
    // E recusada ao aceitar.
    await entrarComo(aparelho, cai);
    await ver("Você entra como atleta");
    servico.api.encerrarSessao(chaves[1].chave);
    await tocar("Entrar na equipe");
    await ver("Entre de novo");
    await entrarComo(aparelho, volta);
    await ver("Você entra como atleta");
    await tocar("Entrar na equipe");
    await ver("2 de 50");
    assert.deepEqual(aparelho.erros.filter(naoEhRecusa), []);
    await conferirSegredos(aparelho);
  },

  async "sessão recusada ao criar a equipe volta a oferecer o Google"() {
    servidor.publicar(comEquipe);
    const { chave } = await servico.cadastrar("Iza Atrasa");
    const aparelho = await novoAparelho(TAMANHOS[1]);
    await aparelho.pagina.goto(`${site}/equipe`);
    await entrarComo(aparelho, "Iza Atrasa");
    await aparelho.pagina.getByLabel("Nome da equipe").fill("Atrasados");
    servico.api.encerrarSessao(chave);
    await aparelho.tocar("Criar equipe");
    await aparelho.ver("Entre de novo");
    await aparelho.botao("Entrar com o Google").waitFor();
    assert.deepEqual(await lerAparelho(aparelho), {});
  },

  async "duas abas: entrar ao mesmo tempo, e trocar de conta com a folha de excluir aberta"() {
    servidor.publicar(comEquipe);
    const [uma, outra] = ["Eli Uma", "Oli Outra"];
    const pessoas = [await servico.cadastrar(uma), await servico.cadastrar(outra)];
    const primeira = await novoAparelho(TAMANHOS[1]);
    const segunda = await abrirAba(primeira.contexto);
    // As duas saem para o Google antes de qualquer uma voltar.
    for (const aba of [primeira, segunda]) {
      await aba.pagina.goto(`${site}/equipe`);
      await aba.tocar("Entrar com o Google");
      await aba.pagina.getByRole("link", { name: uma }).waitFor();
    }
    await primeira.pagina.getByRole("link", { name: uma }).click();
    await primeira.ver("Oi, Eli");
    await primeira.tocar("Sua conta");
    await primeira.tocar("Excluir minha conta");
    await primeira.ver(`A conta ${pessoas[0].email} é excluída`);

    await segunda.pagina.getByRole("link", { name: outra }).click();
    await segunda.ver("Oi, Oli");
    naRota(segunda, "/equipe");
    // Voltar para a primeira aba.
    await primeira.pagina.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await primeira.ver("Oi, Oli");
    assert.equal(await primeira.botao("Excluir minha conta").count(), 0);
    const ids = pessoas.map(({ id }) => id);
    const contas = await servico.api.admin("select 1 from auth.users where id = any($1)", [ids]);
    assert.equal(contas.length, 2, "ninguém foi excluído");
    assert.deepEqual([...primeira.erros, ...segunda.erros], []);
  },

  async "código ou recusa repetidos no endereço não deixam a página branca"() {
    servidor.publicar(comEquipe);
    for (const repetido of ["code=a&code=b", "error=a&error=b"]) {
      const aparelho = await novoAparelho(TAMANHOS[1]);
      await aparelho.pagina.goto(`${site}/equipe?${repetido}`);
      await aparelho.botao("Entrar com o Google").waitFor();
      naRota(aparelho, "/equipe");
      assert.deepEqual(aparelho.erros.filter(naoEhRecusa), []);
    }
  },

  async "link com %23 no lugar de # também abre"() {
    servidor.publicar(comEquipe);
    const aparelho = await novoAparelho(TAMANHOS[0]);
    await aparelho.pagina.goto(`${site}/equipe`);
    await entrarComo(aparelho, "Nico Vinte");
    const link = await criarEConvidar(aparelho, "Vinte e Três");
    const outro = await novoAparelho(TAMANHOS[0]);
    await outro.pagina.goto(link.replace("#", "%23"));
    await outro.ver(/^Nico.* chamou você para Vinte e Três$/);
    naRota(outro, "/convite");
  },
};

for (const tamanho of TAMANHOS) {
  const marca = `${tamanho.width}×${tamanho.height}`;

  provas[`de criar a equipe até aparecer na lista, em ${marca}`] = async () => {
    servidor.publicar(comEquipe);
    const [nomeDela, nomeDele] = [`Dani ${tamanho.width}`, `Rafa ${tamanho.width}`];
    await servico.cadastrar(nomeDela);
    const rafa = await servico.cadastrar(nomeDele);

    const tecnico = await novoAparelho(tamanho);
    await tecnico.pagina.goto(`${site}/`);
    await tecnico.pagina.getByText("Equipe", { exact: true }).click();
    await tecnico.botao("Entrar com o Google").waitFor();
    await conferirTela(tecnico, "EqEntrar");
    await entrarComo(tecnico, "Cancelar");
    await tecnico.ver("Todo mundo vendo a mesma tática");
    naRota(tecnico, "/equipe");
    await conferirSemErro(tecnico);
    await entrarComo(tecnico, nomeDela);
    await tecnico.ver("Oi, Dani");
    naRota(tecnico, "/equipe");
    await conferirTela(tecnico, "EqCriar");
    await tecnico.pagina.getByLabel("Nome da equipe").fill("Leões da Vila");
    await tecnico.tocar("Criar equipe");
    await tecnico.ver("1 de 50");
    await tecnico.tocar("Convidar");
    await conferirTela(tecnico, "EqConvidar");
    await tecnico.tocar("Fechar");
    const link = await convidar(tecnico);
    await conferirTela(tecnico, "EqConvitePronto");
    assert.match(link, new RegExp(`^${site}/convite#[0-9a-f]{64}$`));

    const atleta = await novoAparelho(tamanho);
    const { pagina } = atleta;
    await pagina.goto(`${site}/`);
    await pagina.evaluate((dados) => Object.assign(localStorage, dados), DA_PESSOA);
    await pagina.goto(link);
    await atleta.ver(/^Dani chamou você para Leões da Vila$/);
    await conferirTela(atleta, "EqConvite");
    naRota(atleta, "/convite");
    await entrarComo(atleta, "Cancelar");
    await atleta.ver("chamou você para");
    naRota(atleta, "/convite");
    await conferirSemErro(atleta);
    await entrarComo(atleta, nomeDele);
    await atleta.ver(`Você entra como atleta, com a conta ${rafa.email}.`);
    naRota(atleta, "/convite");
    await conferirTela(atleta, "EqConviteDentro");
    await atleta.tocar("Entrar na equipe");
    await atleta.ver("2 de 50");
    naRota(atleta, "/equipe");
    await conferirTela(atleta, "EqMembros-atleta");
    assert.equal(await atleta.botao("Convidar").count(), 0, "atleta não convida");
    assert.equal(await atleta.botao(new RegExp(nomeDela)).count(), 0, "nem abre ninguém");
    const guardado = await lerAparelho(atleta);
    assert.doesNotMatch(JSON.stringify(guardado), CODIGO_USADO(link), "código depois de usado");
    assert.doesNotMatch(JSON.stringify(guardado), /segredo-do-google/);

    await tecnico.pagina.reload();
    await tecnico.ver(nomeDele);
    await conferirTela(tecnico, "EqSemPosicao");
    await tecnico.tocar(new RegExp(nomeDele));
    await conferirTela(tecnico, "EqPessoa");
    await tecnico.pagina.getByRole("radio", { name: "Pivô" }).click();
    await tecnico.pagina.waitForTimeout(500);
    await tecnico.pagina.getByRole("radio", { name: /^Editor/ }).click();
    await tecnico.pagina.waitForTimeout(500);
    await tecnico.pagina.getByRole("radio", { name: /^Atleta/ }).click();
    await tecnico.ver("os que chamam editor foram cancelados");
    await conferirTela(tecnico, "estado-papel-rebaixado");
    await tecnico.tocar("Passar a posse");
    await conferirTela(tecnico, "EqPosse");
    await tecnico.tocar("Voltar");
    await tecnico.tocar("Remover");
    await conferirTela(tecnico, "EqRemover");
    await tecnico.tocar("Fechar");
    await tecnico.tocar("Convidar");
    await conferirTela(tecnico, "estado-convidar-com-link-aberto");
    await tecnico.tocar("Fechar");

    await tecnico.tocar(/Trocar$/);
    await conferirTela(tecnico, "EqSuasEquipes");
    await tecnico.tocar("Mudar o nome");
    await conferirTela(tecnico, "EqNome");
    await tecnico.pagina.getByLabel("Nome da equipe").fill("Leões");
    await tecnico.tocar("Salvar");
    await tecnico.botao("Equipe Leões. Trocar").waitFor();
    await tecnico.tocar(/Trocar$/);
    await tecnico.tocar("Criar outra equipe");
    await tecnico.pagina.getByLabel("Nome da equipe").fill("Sub-20");
    await tecnico.tocar("Criar equipe");
    await tecnico.botao("Equipe Sub-20. Trocar").waitFor();
    await tecnico.pagina.reload();
    await tecnico.botao("Equipe Sub-20. Trocar").waitFor();
    await tecnico.tocar("Sua conta");
    await conferirTela(tecnico, "EqConta");
    await tecnico.tocar("Sair de Sub-20");
    await conferirTela(tecnico, "EqSairSozinho");
    await tecnico.tocar("Fechar");
    await tecnico.tocar("Sua conta");
    await tecnico.tocar("Excluir minha conta");
    await tecnico.ver("Passe a posse de Leões e depois exclua a conta");
    await conferirTela(tecnico, "estado-excluir-conta-com-gente-na-equipe");
    await tecnico.tocar("Escolher pessoa");
    await tecnico.botao("Equipe Leões. Trocar").waitFor();
    await tecnico.ver("Toque em quem vai ficar no seu lugar");
    await conferirTela(tecnico, "estado-dica-de-quem-fica");

    await atleta.tocar("Sua conta");
    await atleta.tocar("Sair da conta");
    await atleta.ver("Todo mundo vendo a mesma tática");
    assert.deepEqual(await lerAparelho(atleta), DA_PESSOA, "sair só apaga o que é da conta");
    await entrarComo(atleta, nomeDele);
    await atleta.ver("2 de 50");
    await atleta.tocar("Sua conta");
    await atleta.tocar("Sair de Leões");
    await conferirTela(atleta, "estado-sair-da-equipe");
    await atleta.tocar("Voltar");
    await atleta.tocar("Excluir minha conta");
    await conferirTela(atleta, "EqExcluirConta");
    await atleta.tocar("Excluir minha conta");
    await atleta.ver("Sua conta foi excluída");
    await conferirTela(atleta, "estado-conta-excluida");
    assert.deepEqual(await lerAparelho(atleta), DA_PESSOA);

    for (const aparelho of [tecnico, atleta]) {
      assert.deepEqual(aparelho.erros, []);
      await conferirSegredos(aparelho);
    }
    await pagina.goBack().catch(() => null);
    assert.doesNotMatch(pagina.url(), CODIGO, "nem voltando no histórico");
  };

  provas[`excluir a equipe e sair dela, em ${marca}`] = async () => {
    servidor.publicar(comEquipe);
    const [cria, chega] = [`Bia ${tamanho.width}`, `Gil ${tamanho.width}`];
    await servico.cadastrar(cria);
    await servico.cadastrar(chega);
    const nome = "Associação Atlética do Bairro São João";
    const tecnico = await novoAparelho(tamanho);
    await tecnico.pagina.goto(`${site}/equipe`);
    await tecnico.pagina.evaluate((dados) => Object.assign(localStorage, dados), DA_PESSOA);
    await entrarComo(tecnico, cria);
    const link = await criarEConvidar(tecnico, nome);
    const pessoa = await novoAparelho(tamanho);
    await pessoa.pagina.goto(link);
    await entrarComo(pessoa, chega);
    await pessoa.tocar("Entrar na equipe");
    await pessoa.ver("2 de 50");
    const [{ id }] = await servico.api.admin(
      `select equipe_id as id from prancheta.membro
       where pessoa_id = (select id from prancheta.perfil where nome = $1)`,
      [chega],
    );
    await servico.api.guardarTrabalho(id, 12, 8);
    const sobraram = async () =>
      (await servico.api.admin("select 1 from prancheta.equipe where id = $1", [id])).length;

    await tecnico.pagina.reload();
    await tecnico.tocar("Sua conta");
    await tecnico.tocar(`Sair de ${nome}`);
    await conferirTela(tecnico, "EqSairDono");
    await tecnico.tocar("Escolher pessoa");
    await tecnico.tocar(new RegExp(chega));
    await tecnico.tocar("Fechar");
    await tecnico.tocar(/Trocar$/);
    await conferirTela(tecnico, "EqSuasEquipes-nome-longo");
    servico.demorar(1500);
    await tecnico.tocar(`Excluir ${nome}`);
    await tecnico.ver("Vendo o que tem na equipe…");
    await conferirTela(tecnico, "estado-contando");
    servico.demorar(0);
    await tecnico.ver("As 12 táticas e os 8 treinos da equipe são apagados para as 2 pessoas.");
    await conferirTela(tecnico, "EqExcluirEquipe-nome-longo");
    await tecnico.tocar("Excluir equipe");
    await tecnico.ver(`Escreva ${nome}.`);
    await conferirTela(tecnico, "estado-excluir-sem-o-nome");
    assert.equal(await sobraram(), 1, "sem o nome não exclui");
    await tecnico.pagina
      .getByLabel(/^Para confirmar/)
      .fill("associacao atletica do bairro sao joao ");
    await tecnico.tocar("Excluir equipe");
    await tecnico.ver("Oi, Bia");
    assert.equal(await sobraram(), 0);
    await pessoa.pagina.reload();
    await pessoa.ver("Oi, Gil");

    await tecnico.pagina.getByLabel("Nome da equipe").fill("Leões do Bairro");
    await tecnico.tocar("Criar equipe");
    await tecnico.ver("1 de 50");
    const contagens = /rest\/v1\/(tatica|treino|membro)\?select=\*/;
    await tecnico.contexto.route(contagens, (rota) => rota.abort());
    await tecnico.tocar(/Trocar$/);
    await tecnico.tocar("Excluir Leões do Bairro");
    await tecnico.ver("As táticas e os treinos da equipe são apagados. Não dá para desfazer.");
    await conferirTela(tecnico, "estado-excluir-sem-contagem");
    await tecnico.contexto.unroute(contagens);
    await tecnico.tocar("Voltar");
    await tecnico.tocar("Sua conta");
    await tecnico.tocar("Excluir minha conta");
    await tecnico.ver("Os convites que você criou deixam de valer.");
    await conferirTela(tecnico, "EqExcluirConta-com-convites");
    await tecnico.tocar("Voltar");
    await tecnico.tocar("Sair de Leões do Bairro");
    await tecnico.tocar("Excluir equipe");
    await tecnico.ver("Oi, Bia");
    await tecnico.tocar("Sua conta");
    await tecnico.tocar("Sair da conta");
    await tecnico.ver("Todo mundo vendo a mesma tática");
    assert.deepEqual(await lerAparelho(tecnico), DA_PESSOA, "o que é da pessoa fica");
    assert.deepEqual([...tecnico.erros, ...pessoa.erros].filter(naoEhRecusa), []);
  };

  provas[`convite cancelado, link cortado e equipe cheia, em ${marca}`] = async () => {
    servidor.publicar(comEquipe);
    const [cria, chega] = [`Lia ${tamanho.width}`, `Téo ${tamanho.width}`];
    await servico.cadastrar(cria);
    await servico.cadastrar(chega);
    const tecnico = await novoAparelho(tamanho);
    await tecnico.pagina.goto(`${site}/equipe`);
    await entrarComo(tecnico, cria);
    const link = await criarEConvidar(tecnico, "Associação Atlética do Bairro São João", /^Editor/);
    await tecnico.tocar("Fechar");
    const outroLink = await convidar(tecnico, /^Editor/);
    await tecnico.tocar("Cancelar este link");
    await tecnico.ver("Link cancelado. Quem abrir não entra mais.");
    await conferirTela(tecnico, "estado-link-cancelado");
    await tecnico.tocar("Fechar");

    const outro = await novoAparelho(tamanho);
    await outro.pagina.goto(outroLink);
    await outro.ver("Este convite não vale mais");
    await outro.pagina.goto(`${site}/`);
    await outro.pagina.goto(link);
    await outro.ver("chamou você para");
    await entrarComo(outro, chega);
    await outro.ver("Você entra como editor, com a conta");
    await outro.botao("Entrar na equipe").waitFor();
    await conferirTela(outro, "EqConviteDentro-nome-longo");
    await encher();
    await outro.tocar("Entrar na equipe");
    await outro.ver("A equipe está cheia");
    await conferirTela(outro, "EqConviteCheia");

    await tecnico.pagina.reload();
    await tecnico.ver("50 de 50");
    await conferirTela(tecnico, "EqMembros-cheia");
    const lista = tecnico.pagina.getByTestId("lista-de-pessoas");
    assert.ok(await lista.evaluate((no) => no.scrollHeight > no.clientHeight), "rola por dentro");

    await tecnico.tocar("Convidar");
    await tecnico.tocar(/^Cancelar 1 link/);
    await tecnico.ver("Links cancelados");
    await conferirTela(tecnico, "estado-links-cancelados");
    await outro.pagina.goto(`${site}/`);
    await outro.pagina.goto(link);
    await outro.ver("Este convite não vale mais");
    await conferirTela(outro, "EqConviteNaoVale");
    await outro.pagina.goto(`${site}/`);
    await outro.pagina.goto(link.slice(0, -9));
    await outro.ver("Este convite não abriu");
    await conferirTela(outro, "estado-convite-cortado");
    await outro.tocar("Ir para Táticas");
    await outro.ver("Táticas");
    assert.deepEqual([...tecnico.erros, ...outro.erros].filter(naoEhRecusa), []);

    async function encher() {
      const nome = "Associação Atlética do Bairro São João";
      await servico.api.admin(
        `with equipe as (select max(id::text)::uuid as id from prancheta.equipe where nome = $1
           and (select count(*) from prancheta.membro m where m.equipe_id = equipe.id) = 1),
         gente as (insert into auth.users (email, raw_user_meta_data)
           select gen_random_uuid() || '@exemplo.test',
             jsonb_build_object('full_name', 'Pessoa ' || lpad(n::text, 2, '0'))
           from generate_series(1, 49) n returning id)
         select id from gente`,
        [nome],
      );
      await servico.api.admin(
        `insert into prancheta.membro (equipe_id, pessoa_id, papel)
         select e.id, p.id, 'atleta' from prancheta.equipe e, prancheta.perfil p
         where e.nome = $1 and p.nome like 'Pessoa %'
           and not exists (select 1 from prancheta.membro m where m.pessoa_id = p.id)
           and (select count(*) from prancheta.membro m where m.equipe_id = e.id) = 1`,
        [nome],
      );
    }
  };
}

const CODIGO_USADO = (link) => new RegExp(link.split("#")[1]);
/** O navegador anota no console toda resposta 4xx, e aqui a recusa é o que se quer ver. */
const naoEhRecusa = (erro) => !/Failed to load resource/.test(erro);
await servico.cadastrar("Vivi Sinal");
await servico.cadastrar("Nico Vinte");
const caiu = await servico.cadastrar("Caio Caiu");

let falhas = 0;
const filtro = process.env.SO ?? "";
for (const [nome, provar] of Object.entries(provas).filter(([nome]) => nome.includes(filtro))) {
  try {
    await provar();
    console.log(`ok   ${nome}`);
  } catch (erro) {
    falhas++;
    console.log(`FALHOU ${nome}\n${erro.stack}`);
    if (telas) await fotografarFalha();
  }
  await Promise.all(navegador.contexts().map((contexto) => contexto.close()));
}
await navegador.close();
await servidor.parar();
await servico.parar();
process.exit(falhas > 0 ? 1 : 0);

async function fotografarFalha() {
  const paginas = navegador.contexts().flatMap((contexto) => contexto.pages());
  for (const [i, pagina] of paginas.entries()) {
    await pagina.screenshot({ path: join(telas, `falha-${i}.png`) }).catch(() => null);
  }
}
