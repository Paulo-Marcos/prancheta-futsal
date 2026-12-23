import type { Desenho, Movimento, Passo, Variante } from "../jogada/jogada";
import { abrirPasso, curvar, moverPeca, passarBola } from "../jogada/edicao";
import { alternarGoleiro, FORMACOES } from "../jogada/formacoes";
import type { Ponto } from "../quadra/medidas";
import { escolherCapa } from "../tatica/capa";
import { arrematar, criarTatica, criarVariante, trocarDesenho } from "../tatica/criar";
import { lerTatica } from "../tatica/lerTatica";
import type { Tatica } from "../tatica/tatica";
import type { Video } from "../tatica/videos";
import { comprimir } from "./compressao";
import { criarEscriba } from "./escriba";
import { LIMITES, percorrerTatica } from "./formato";
import { emLetras } from "./base62";
import { emoldurar, escreverLink, lerLink, lerMensagem, VERSAO_DO_LINK } from "./link";
import { COMPLETA, criarAcaso, sortearTatica } from "./taticaDeTeste";
import { VOCABULARIO } from "./vocabulario";

const codigoDe = (tatica: Tatica) => escreverLink(tatica).split("#")[1]!;
/** Um link bem emoldurado com o que se quiser dentro, como faria quem quer enganar o app. */
const forjar = (escrever: Parameters<typeof comprimir>[1], versao = VERSAO_DO_LINK) =>
  emoldurar(
    versao,
    emLetras(
      comprimir((fio) => criarEscriba(fio).texto(VOCABULARIO, VOCABULARIO.length), escrever),
    ),
  );
const CODIGO = codigoDe(COMPLETA);
const NA_DEFESA = criarTatica({
  id: "d",
  nome: "Marcação",
  tipo: "Marcação",
  parte: "defesa",
  formacao: "1-2-1",
});

describe("ida e volta", () => {
  it("traz a tática igual, com tudo o que a tela mostra", () => {
    const lido = lerLink(CODIGO);
    expect(lido).toEqual({ tatica: COMPLETA });
    // A ordem é a em que as peças são desenhadas, umas sobre as outras.
    const { tatica } = lido as { tatica: Tatica };
    expect(Object.keys(tatica.variantes[0].desenho.inicio.pecas)).toEqual([
      "P",
      "F",
      "E",
      "D",
      "G",
    ]);
  });

  it("vale para 150 táticas sorteadas, em qualquer lugar da quadra", () => {
    for (let semente = 0; semente < 150; semente++) {
      const tatica = lerTatica(sortearTatica(semente));
      expect(lerLink(codigoDe(tatica))).toEqual({ tatica });
    }
  });

  it("vale para uma tática nova, sem passos", () => {
    const nova = criarTatica({ id: "n", nome: "Nova", tipo: "Rotação", formacao: "Escanteio" });
    expect(lerLink(codigoDe(nova))).toEqual({ tatica: nova });
    expect(lerLink(codigoDe(arrematar(nova)))).toEqual({ tatica: arrematar(nova) });
  });

  it("guarda até meio emoji, que sobra quando o campo corta o texto no limite", () => {
    const nome = "Gol 🧤".slice(0, 5);
    expect(lerLink(codigoDe({ ...COMPLETA, nome }))).toEqual({ tatica: { ...COMPLETA, nome } });
  });

  it("não arredonda nada do que o editor grava, porque ele já grava em centímetros", () => {
    const { inteiro, um } = criarAcaso(3);
    const solto = (): Ponto => [inteiro(1e6) / 45_678.9 - 1, inteiro(1e6) / 45_678.9 - 1];
    for (const formacao of FORMACOES) {
      let tatica = criarTatica({ id: "e", nome: "Editada", tipo: "Rotação", formacao });
      let desenho = alternarGoleiro(tatica.variantes[0].desenho);
      for (let numero = 1; numero <= 6; numero++) {
        desenho = abrirPasso(desenho);
        for (const peca of ["F", "E", "G", "X2"] as const) {
          desenho = moverPeca(desenho, numero, peca, solto());
          desenho = curvar(desenho, numero, peca, solto());
          desenho = moverPeca(desenho, um([0, numero]), peca, solto());
        }
        desenho = passarBola(desenho, numero, um(["D", "P", solto()]));
      }
      tatica = arrematar(trocarDesenho(tatica, "variante-1", desenho));
      expect(tatica.variantes[0].desenho.passos).toHaveLength(6);
      expect(lerLink(codigoDe(tatica))).toEqual({ tatica });
    }
  });

  it("arredonda ao centímetro o que não veio do editor, e só uma vez", () => {
    const [principal, ...outras] = COMPLETA.variantes;
    const pecas = { ...principal.desenho.inicio.pecas, F: [9.99801, 17.4972] as const };
    const desenho = { ...principal.desenho, inicio: { ...principal.desenho.inicio, pecas } };
    const quebrada: Tatica = { ...COMPLETA, variantes: [{ ...principal, desenho }, ...outras] };
    const { tatica } = lerLink(codigoDe(quebrada)) as { tatica: Tatica };
    expect(tatica.variantes[0].desenho.inicio.pecas.F).toEqual([10, 17.5]);
    expect(lerLink(codigoDe(tatica))).toEqual({ tatica });
  });

  it("quem recebeu e mandou adiante manda a mesma tática", () => {
    const adotada = { ...COMPLETA, id: "outro-id", origem: COMPLETA.id };
    expect(codigoDe(adotada)).toBe(CODIGO);
  });

  it("os links já enviados continuam abrindo: o formato da versão 1 não muda", () => {
    expect(CODIGO).toBe(
      "103G1ZXIJXAfUnpFoZtqdWsTXlw6SCHlHW8ec6c4xt6Wj2cO1b8gVVTeEg1AxrcA7S7oEz4pwjIC3yW3JhFxjf8CzWfMHIyLXogkgTTit2gAFw8AELv9YesSkuvdcF8vB3fo6mTtH8VHSDA2DFD99igE3BxsrHE6MsU9JKkLVJqoEhvN9PreJD7OgSp1g1WJEGJqNuKxPYcBB8Zcx687",
    );
    // O começo traz o tamanho e a soma de todas as letras: basta ele para provar um link comprido.
    const longa = sortearTatica(5, { variantes: 4, passos: 8, cheia: true });
    expect(codigoDe(longa).slice(0, 10)).toBe("112L2ViSuQ");
  });
});

describe("parte da quadra", () => {
  const inteira = criarTatica({ ...NA_DEFESA, parte: "inteira", formacao: "3-1" });

  it.each([
    ["defesa", NA_DEFESA],
    ["inteira", inteira],
  ])("%s: chega em quem recebe, em todas as variantes, na versão 2", (parte, tatica) => {
    const { tatica: comDuas } = criarVariante(tatica, {
      ...{ de: "variante-1", passo: 0, nome: "Outra", quandoUsar: "" },
    });
    const codigo = codigoDe(comDuas);
    expect(codigo[0]).toBe("2");
    expect(lerLink(codigo)).toEqual({ tatica: comDuas });
    expect(comDuas.variantes.map(({ desenho }) => desenho.parte)).toEqual([parte, parte]);
  });

  it("os links já enviados continuam abrindo: o formato da versão 2 não muda", () => {
    expect(codigoDe(NA_DEFESA)).toBe(
      "201I1hsHAIFetWxUlNR5TWiQ4BrFxHSprDG8oqIxGa8yX1Jw8om8u1fppOvEKwso67mongBP2ofRrI1FeloUWt2oqB",
    );
  });

  it("a de ataque segue na versão 1, que os apps antigos abrem", () => {
    expect(CODIGO[0]).toBe("1");
    expect(lerLink(CODIGO)).not.toHaveProperty("tatica.variantes.0.desenho.parte");
  });

  it("a versão 2 também lê o ataque, para quem um dia escrever assim", () => {
    const codigo = forjar((fio) => void percorrerTatica(fio, COMPLETA, { comVideos: false }), 2);
    expect(codigo[0]).toBe("2");
    expect(lerLink(codigo)).toEqual({ tatica: COMPLETA });
  });

  it("recusa o forjado que diz defesa e tem peça no ataque", () => {
    const [variante] = NA_DEFESA.variantes;
    const desenho = moverPeca({ ...variante.desenho, parte: "ataque" }, 0, "F", [10, 5]);
    const errada: Tatica = {
      ...NA_DEFESA,
      variantes: [{ ...variante, desenho: { ...desenho, parte: "defesa" } }],
    };
    const codigo = forjar((fio) => void percorrerTatica(fio, errada));
    expect(lerLink(codigo)).toEqual({ problema: "alterado" });
  });
});

describe("vídeos", () => {
  const VIDEOS = [
    { url: "https://youtu.be/dQw4w9WgXcQ", nome: "Final do ano passado, 2º tempo" },
    { url: "https://www.instagram.com/reel/C1a2b3/" },
  ];
  const COM_VIDEOS: Tatica = { ...COMPLETA, videos: VIDEOS };
  /** O que um app mudado por alguém escreveria. */
  const forjarVideos = (videos: readonly { url: string; nome?: string }[]) =>
    lerLink(forjar((fio) => void percorrerTatica(fio, { ...COMPLETA, videos })));

  it.each([
    ["ataque", COM_VIDEOS],
    ["defesa", { ...NA_DEFESA, videos: VIDEOS }],
    ["cinco vídeos cheios", { ...COMPLETA, videos: encher() }],
  ])("%s: chegam em quem recebe, na versão 3", (_, tatica) => {
    const codigo = codigoDe(tatica);
    expect(codigo[0]).toBe("3");
    expect(lerLink(codigo)).toEqual({ tatica });
  });

  function encher() {
    return Array.from({ length: LIMITES.videos }, (_, i) => ({
      url: `https://youtu.be/${i}`.padEnd(LIMITES.linkDoVideo, "a"),
      nome: `${i}`.padEnd(LIMITES.nomeDoVideo, "ã"),
    }));
  }

  it("sem vídeo, o link é o de sempre, letra por letra", () => {
    for (const videos of [undefined, []]) {
      expect(codigoDe({ ...COMPLETA, videos })).toBe(CODIGO);
      expect(codigoDe({ ...NA_DEFESA, videos })).toBe(codigoDe(NA_DEFESA));
    }
  });

  it("os links já enviados continuam abrindo: o formato da versão 3 não muda", () => {
    expect(codigoDe(COM_VIDEOS)).toBe(
      "304p2Qx93AAfUnpFoZtqdWsTXlw6SCHlHW8ec6c4xt6Wj2cO1b8gVVTeEg1AxrcA7S7oEz4pwjIC3yW3JhFxjf8CzWfMHIyLXogmr4emL5SGwlX7aExAgG37nmXNS1sOqr7Ug4y9h3vQntcQ1DXZlu6EXGFH3xRD6o0FBGCv0nZdcNOQXpQciUyCe8cwx8i8142E3rN9EwYgOXHiFcCk6u6NtcifdWQkQvsmd8kc5vHEV6MdgATSfJculZpYoFyn7uDSRGHnzPXv2YCBP11085Oqn9eei3PC4WnCLZOPr16QpDNOeoGpd",
    );
  });

  it.each([
    ["de fora da lista", "https://meusite.com/video"],
    ["que é código", "javascript:alert(1)"],
    ["que leva a outro site", "https://www.youtube.com/redirect?q=https://meusite.com"],
    ["com usuário", "https://youtube.com@meusite.com/watch?v=a"],
    ["com o que não se vê", "https://youtu.be/a\u202eb"],
  ])("o vídeo %s fica de fora sozinho: a tática abre com os outros", (_, url) => {
    expect(forjarVideos([{ url, nome: "Veja" }, ...VIDEOS])).toEqual({ tatica: COM_VIDEOS });
    expect(forjarVideos([{ url }])).toEqual({ tatica: COMPLETA });
  });

  it("o do Drive chega sem o domínio que escolheria a tela de senha", () => {
    const [url, limpo] = ["/a/evil.com", ""].map(
      (dominio) => `https://drive.google.com${dominio}/file/d/1a2B3c/view`,
    );
    expect(forjarVideos([{ url: url! }])).toEqual({
      tatica: { ...COMPLETA, videos: [{ url: limpo }] },
    });
    expect(forjarVideos([{ url: "https://drive.google.com/a/evil.com" }])).toEqual({
      tatica: COMPLETA,
    });
  });

  it("o nome chega limpo, e o repetido uma vez só", () => {
    const [primeiro, segundo] = VIDEOS;
    const sujo = { ...primeiro!, nome: `\u202e${primeiro!.nome}\u0007` };
    expect(forjarVideos([sujo, segundo!, primeiro!])).toEqual({ tatica: COM_VIDEOS });
  });

  it("mais do que cabe no app é link feito para travar, e não abre", () => {
    const [video] = VIDEOS;
    const demais = new Array(LIMITES.videos + 1).fill(video);
    expect(() => forjarVideos(demais)).toThrow("videos");
    const comprido = { url: `https://youtu.be/${"a".repeat(LIMITES.linkDoVideo)}` };
    expect(() => forjarVideos([comprido])).toThrow(`${LIMITES.linkDoVideo}`);
  });
});

describe("tamanho", () => {
  it("só usa letras e números, que nenhum aplicativo corta ou formata", () => {
    expect(escreverLink(COMPLETA)).toMatch(/^\/recebida#[0-9A-Za-z]+$/);
  });

  it("4 variantes de 8 passos com os textos cheios cabem em 6 mil letras", () => {
    const cheia = sortearTatica(5, { variantes: 4, passos: 8, cheia: true });
    expect(escreverLink(cheia).length).toBeLessThan(6000);
    expect(lerLink(codigoDe(cheia))).toEqual({ tatica: cheia });
  });

  it("recusa a tática que passa do que um link leva", () => {
    const enorme = sortearTatica(5, { variantes: 20, passos: 30, cheia: true });
    expect(() => escreverLink(enorme)).toThrow("grande demais");
    expect(() => escreverLink({ ...COMPLETA, texto: "a".repeat(601) })).toThrow("600");
    expect(() => escreverLink({ ...COMPLETA, tipo: " Rotação" })).toThrow("conferência");
  });
});

describe("link estragado", () => {
  it("cortado em qualquer ponto, veio incompleto", () => {
    for (let fim = 0; fim < CODIGO.length; fim++) {
      expect(lerLink(CODIGO.slice(0, fim))).toEqual({ problema: "incompleto" });
    }
  });

  it("com qualquer letra trocada, não abre", () => {
    for (let i = 0; i < CODIGO.length; i++) {
      const outra = CODIGO[i] === "x" ? "y" : "x";
      expect(lerLink(CODIGO.slice(0, i) + outra + CODIGO.slice(i + 1))).toHaveProperty("problema");
    }
    expect(lerLink(CODIGO.toLowerCase())).toHaveProperty("problema");
  });

  it("de um app mais novo, diz isso em vez de estragado, mas só se chegou inteiro", () => {
    const futuro = emoldurar(
      VERSAO_DO_LINK + 1,
      "miolo que este app nem tenta entender".replace(/ /g, ""),
    );
    expect(lerLink(futuro)).toEqual({ problema: "futuro" });
    expect(lerLink(futuro.slice(0, -1))).toEqual({ problema: "incompleto" });
    expect(lerLink("9" + CODIGO.slice(1))).toEqual({ problema: "alterado" });
    expect(lerLink(emoldurar(0, "abc"))).toEqual({ problema: "alterado" });
  });

  it("lixo sorteado nunca derruba o app nem vira tática, nem com a moldura certa", () => {
    const { inteiro, um } = criarAcaso(9);
    const letras = [..."0123456789ABCXYZabcxyz"];
    for (let vez = 0; vez < 300; vez++) {
      const lixo = Array.from({ length: inteiro(400) }, () => um(letras)).join("");
      expect(lerLink(lixo)).toHaveProperty("problema");
      const lido = lerLink(emoldurar(VERSAO_DO_LINK, lixo));
      if ("tatica" in lido) expect(lerTatica(lido.tatica)).toEqual(lido.tatica);
    }
    for (const estranho of ["", "#", "🧤", "%", "../../x", "<script>", "\0".repeat(50)]) {
      expect(lerLink(estranho)).toEqual({ problema: "incompleto" });
    }
  });
});

describe("link feito para enganar", () => {
  const [principal, ...outras] = COMPLETA.variantes;
  const comPasso = (passo: object): Tatica => ({
    ...COMPLETA,
    variantes: [
      {
        ...principal,
        desenho: {
          ...principal.desenho,
          passos: [{ ...principal.desenho.passos[0]!, ...passo }],
        },
      },
      ...outras,
    ],
  });

  it.each<[string, Tatica]>([
    ["peça longe da quadra", comPasso({ movimentos: { E: { ate: [600, 1] } } })],
    ["curva por fora da quadra", comPasso({ movimentos: { E: { ate: [6, 1], via: [6, 90] } } })],
    ["movimento de quem não está em quadra", comPasso({ movimentos: { X1: { ate: [6, 1] } } })],
    ["bola com quem não está em quadra", comPasso({ bola: "GA" })],
    ["bola fora do mundo", comPasso({ bola: [50, 50] })],
    ["bloqueio do goleiro", comPasso({ bloqueio: "G" })],
    ["nome em branco", { ...COMPLETA, nome: "  " }],
    ["nome só de espaço invisível", { ...COMPLETA, nome: "\u200b\u3164\u2800" }],
    ["tipo com espaço sobrando", { ...COMPLETA, tipo: " Rotação" }],
    ["duas variantes com o mesmo id", { ...COMPLETA, variantes: [principal, principal] }],
  ])("recusa %s", (_, tatica) => {
    expect(lerLink(forjar((fio) => void percorrerTatica(fio, tatica)))).toEqual({
      problema: "alterado",
    });
  });

  it.each<Tatica["capa"]>([
    { passo: 9, canto: [0, 0] },
    { passo: 0, canto: [500, 0] },
  ])("troca a capa que mostraria o vazio: %j", (capa) => {
    const lido = lerLink(codigoDe({ ...COMPLETA, capa }));
    expect(lido).toEqual({
      tatica: { ...COMPLETA, capa: escolherCapa(principal.desenho) },
    });
  });

  it("limpa o texto que viraria a tela de quem lê", () => {
    const suja = { ...COMPLETA, nome: "Gol\u202e\nfalso\u0007" };
    expect(lerLink(forjar((fio) => void percorrerTatica(fio, suja)))).toEqual({
      tatica: { ...COMPLETA, nome: "Gol falso" },
    });
  });

  it("para no primeiro excesso, sem ler o resto", () => {
    let lidos = 0;
    const infinito = () => {
      lidos++;
      return 0x41;
    };
    expect(() => percorrerTatica(infinito)).toThrow(`${LIMITES.id}`);
    expect(lidos).toBe(LIMITES.id + 1);
  });

  it("poucas letras que se abrem em muitas param no limite total", () => {
    const [longo] = [{ ...principal, quandoUsar: "\u{ffff}".repeat(200) }];
    const muitas = Array.from({ length: 20 }, (_, i) => ({
      ...longo,
      id: `v${i}`,
      desenho: {
        ...principal.desenho,
        passos: new Array(30).fill({ texto: "\u{ffff}".repeat(200), movimentos: {}, bola: "E" }),
      },
    })) as unknown as Tatica["variantes"];
    expect(() => percorrerTatica((byte) => byte, { ...COMPLETA, variantes: muitas })).toThrow(
      "grande demais",
    );
  });
});

describe("achar na mensagem", () => {
  const SITE = "https://paulo-marcos.github.io/prancheta-futsal";
  const link = SITE + escreverLink(COMPLETA);
  const cortado = link.slice(0, -9);
  const outra = SITE + escreverLink({ ...COMPLETA, nome: "Outra tática" });

  it.each([
    ["sozinho", link],
    ["no meio da conversa", `Segue a tática:\n${link}\nTreina hoje!`],
    ["com ponto ou parênteses no fim", `(${link}).`],
    ["colado na linha seguinte por um campo de uma linha só", `Segue:${link}Treina hoje`],
    ["quebrado em linhas por um e-mail", link.replace(/.{60}/g, "$&\r\n")],
    ["com o # trocado por %23", link.replace("#", "%23")],
    ["com barra antes do #", link.replace("#", "/#")],
    ["com o que uma rede social acrescenta", link.replace("#", "?fbclid=IwAR0a_b-c%3D&x=1#")],
    ["com o acréscimo e o %23", link.replace("#", "?fbclid=IwAR0%3D%23")],
    ["depois de um link cortado", `${cortado}\nesse veio cortado, tenta este: ${link}`],
    ["antes de outro que também abre", `${link}\n${outra}`],
  ])("abre o link %s", (_, mensagem) => {
    expect(lerMensagem(mensagem)).toEqual({ tatica: COMPLETA });
  });

  it("abre o link quebrado em qualquer ponto do endereço e do código", () => {
    for (let ponto = 1; ponto < link.length; ponto++) {
      const mensagem = `Segue:\n${link.slice(0, ponto)}\r\n${link.slice(ponto)}\nTreina hoje!`;
      expect([ponto, lerMensagem(mensagem)]).toEqual([ponto, { tatica: COMPLETA }]);
    }
  });

  it.each(["\u200b", "\u2060", "\u00ad", "\ufeff"])(
    "abre o link com espaço invisível no meio: %j",
    (invisivel) => {
      for (let ponto = 1; ponto < link.length; ponto++) {
        const mensagem = link.slice(0, ponto) + invisivel + link.slice(ponto);
        expect([ponto, lerMensagem(mensagem)]).toEqual([ponto, { tatica: COMPLETA }]);
      }
    },
  );

  it("diz o que houve com o link cortado que ainda veio quebrado antes do código", () => {
    const quebrado = cortado.replace("/recebida", "/rece\nbida");
    expect(lerMensagem(quebrado)).toEqual({ problema: "incompleto" });
  });

  it("separa quem não mandou link de quem mandou um estragado", () => {
    expect(lerMensagem("oi, segue a tática")).toBeNull();
    expect(lerMensagem("https://site.exemplo/recebidas#abc")).toBeNull();
    const incompleto = { problema: "incompleto" };
    expect(lerMensagem(link.slice(0, link.indexOf("#")))).toEqual(incompleto);
    expect(lerMensagem(`${cortado}\n\nOlha essa tática que o professor mandou`)).toEqual(
      incompleto,
    );
    const futuro = `${SITE}/recebida#${emoldurar(VERSAO_DO_LINK + 1, "abc")}`;
    expect(lerMensagem(`${cortado} ${futuro}`)).toEqual({ problema: "futuro" });
  });

  it("não trava com uma mensagem enorme cheia de links falsos", () => {
    const antes = Date.now();
    for (const falso of ["/recebida#", "/recebida?", "/recebida%23 ", "/recebida#1zzz"]) {
      expect(lerMensagem(falso.repeat(200_000))).toHaveProperty("problema");
    }
    expect(Date.now() - antes).toBeLessThan(5000);
  });
});

describe("texto que mexe na tela", () => {
  const comTipo = (tipo: string): Tatica => ({ ...COMPLETA, tipo });
  /** O que um app mudado por alguém escreveria: `escreverLink` limpa antes. */
  const semLimpar = (tatica: Tatica) => lerLink(forjar((fio) => void percorrerTatica(fio, tatica)));

  it.each([
    ["marca no começo", "\u200e Saída nossa"],
    ["marca no meio", "Saída \u2066 nossa"],
    ["marca no fim", "Saída nossa \u200f"],
    ["controles", "\u0007 Saída\u0000 nossa\u001b"],
  ])("%s: compartilhar gera link que abre, e quem recebe o forjado vê limpo", (_, tipo) => {
    const limpa = { tatica: comTipo("Saída nossa") };
    expect(lerLink(codigoDe(comTipo(tipo)))).toEqual(limpa);
    expect(semLimpar(comTipo(tipo))).toEqual(limpa);
  });

  it("nome que não se vê: compartilhar põe um que se vê, e o forjado é recusado", () => {
    const [variante, ...outras] = COMPLETA.variantes;
    const antigas: [Tatica, object][] = [
      [{ ...COMPLETA, nome: "\u200b" }, { nome: "Sem nome" }],
      [comTipo("\u202e"), { tipo: "Sem tipo" }],
      [
        { ...COMPLETA, variantes: [{ ...variante, nome: "\u2800" }, ...outras] },
        { variantes: [{ ...variante, nome: "Principal" }, ...outras] },
      ],
    ];
    for (const [antiga, trocado] of antigas) {
      expect(lerLink(codigoDe(antiga))).toEqual({ tatica: { ...COMPLETA, ...trocado } });
      expect(semLimpar(antiga)).toEqual({ problema: "alterado" });
    }
  });
});

/**
 * Campo novo na tática derruba a compilação aqui: ou ele vai no link, com versão nova, ou ele se perde
 * sem ninguém notar em quem recebe. Veja o ADR 0004.
 */
describe("todo campo vai no link", () => {
  const TATICA: Record<Exclude<keyof Tatica, "origem">, true> = {
    id: true,
    nome: true,
    tipo: true,
    sistema: true,
    texto: true,
    videos: true,
    capa: true,
    variantes: true,
  };
  const CAPA: Record<keyof Tatica["capa"], true> = { passo: true, canto: true };
  const VARIANTE: Record<keyof Variante, true> = {
    id: true,
    nome: true,
    quandoUsar: true,
    desenho: true,
  };
  const DESENHO: Record<keyof Desenho, true> = {
    versao: true,
    parte: true,
    inicio: true,
    passos: true,
  };
  const INICIO: Record<keyof Desenho["inicio"], true> = { pecas: true, bola: true };
  const PASSO: Record<keyof Passo, true> = {
    texto: true,
    movimentos: true,
    bola: true,
    bloqueio: true,
  };
  const MOVIMENTO: Record<keyof Movimento, true> = { ate: true, via: true };
  const VIDEO: Record<keyof Video, true> = { url: true, nome: true };

  const videos = [{ url: "https://youtu.be/a", nome: "Final" }];
  const { tatica } = lerLink(codigoDe({ ...COMPLETA, videos })) as { tatica: Tatica };
  const { desenho } = tatica.variantes[0];
  // O ataque não diz a parte: quem tem todos os campos é a tática das outras.
  const { tatica: naDefesa } = lerLink(codigoDe(NA_DEFESA)) as { tatica: Tatica };
  it.each<[string, object, object]>([
    ["tática", TATICA, tatica],
    ["capa", CAPA, tatica.capa],
    ["variante", VARIANTE, tatica.variantes[0]],
    ["desenho", DESENHO, naDefesa.variantes[0].desenho],
    ["início", INICIO, desenho.inicio],
    ["passo", PASSO, desenho.passos[0]!],
    ["movimento", MOVIMENTO, desenho.passos[0]!.movimentos.E!],
    ["vídeo", VIDEO, tatica.videos![0]!],
  ])("%s", (_, campos, recebido) => {
    expect(Object.keys(recebido).sort()).toEqual(Object.keys(campos).sort());
  });
});
