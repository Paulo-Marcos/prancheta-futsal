import { criarTatica } from "./criar";
import { lerTatica } from "./lerTatica";
import { LIMITES } from "./limites";
import {
  acharLinkDeVideo,
  conferirLinkDeVideo,
  lerVideos,
  montarVideo,
  nomearVideo,
  siteDoVideo,
  SITES_DE_VIDEO,
} from "./videos";

const NO_YOUTUBE = "https://youtu.be/dQw4w9WgXcQ";

describe("os links que as pessoas compartilham", () => {
  it.each([
    ["YouTube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s"],
    ["YouTube", "https://m.youtube.com/watch?v=dQw4w9WgXcQ"],
    ["YouTube", "https://youtube.com/shorts/abc-DEF_123"],
    ["YouTube", "https://www.youtube.com/live/abc123?feature=shared#t=10"],
    ["YouTube", NO_YOUTUBE],
    ["Instagram", "https://www.instagram.com/reel/C1a2b3/"],
    ["YouTube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL1&index=2"],
    ["YouTube", "https://www.youtube.com/playlist?list=PL1"],
    ["YouTube", "https://www.youtube.com/embed/dQw4w9WgXcQ?start=42"],
    ["YouTube", "https://youtube.com/clip/UgkxAbc-1"],
    ["YouTube", "https://music.youtube.com/watch?v=dQw4w9WgXcQ"],
    ["Instagram", "https://instagram.com/p/C1a2b3/?img_index=2"],
    ["Instagram", "https://www.instagram.com/futsal.br/reel/C1a2b3/"],
    ["Instagram", "https://www.instagram.com/reels/C1a2b3/"],
    ["Instagram", "https://www.instagram.com/tv/C1a2b3/"],
    ["Instagram", "https://www.instagram.com/share/reel/BAabc_1"],
    ["Instagram", "https://www.instagram.com/share/BAabc_1"],
    ["Instagram", "https://www.instagram.com/stories/futsal.br/3100000000000000000/"],
    ["Instagram", "https://www.instagram.com/s/aGlnaGxpZ2h0OjE3?story_media_id=1_2"],
    ["TikTok", "https://vm.tiktok.com/ZMabc123/"],
    ["TikTok", "https://www.tiktok.com/@futsal.br/video/7300000000000000000?is_from_webapp=1"],
    ["TikTok", "https://www.tiktok.com/%40futsal.br/video/7300000000000000000"],
    ["TikTok", "https://www.tiktok.com/t/ZTabc123/"],
    ["TikTok", "https://m.tiktok.com/v/7300000000000000000.html"],
    ["TikTok", "https://vt.tiktok.com/ZSabc123/"],
    ["TikTok", "https://lite.tiktok.com/t/ZSabc123/"],
    ["Facebook", "https://www.facebook.com/share/v/1AbCdEf/"],
    ["Facebook", "https://www.facebook.com/share/r/1AbCdEf/"],
    ["Facebook", "https://www.facebook.com/share/1AbCdEf/"],
    ["Facebook", "https://www.facebook.com/watch/?v=123"],
    ["Facebook", "https://www.facebook.com/watch/live/?v=123"],
    ["Facebook", "https://www.facebook.com/reel/123"],
    ["Facebook", "https://www.facebook.com/video.php?v=123"],
    ["Facebook", "https://www.facebook.com/futsal.br/videos/123/"],
    ["Facebook", "https://www.facebook.com/futsal.br/videos/saida-de-tres/123/"],
    ["Facebook", "https://www.facebook.com/futsal.br/videos/vb.10/123/"],
    ["Facebook", "https://www.facebook.com/futsal.br/posts/pfbid02abc"],
    ["Facebook", "https://www.facebook.com/groups/futsal.br/permalink/123/"],
    ["Facebook", "https://mbasic.facebook.com/story.php?story_fbid=1&id=2"],
    ["Facebook", "https://m.facebook.com/story.php?story_fbid=1&id=2"],
    ["Facebook", "https://fb.watch/abc123/"],
    ["Vimeo", "https://vimeo.com/76979871/ab12cd?share=copy"],
    ["Google Drive", "https://drive.google.com/file/d/1a2B3c/view?usp=sharing"],
    ["Vimeo", "https://vimeo.com/channels/futsal/76979871"],
    ["Vimeo", "https://vimeo.com/groups/futsal/videos/76979871"],
    ["Vimeo", "https://vimeo.com/showcase/123/video/76979871"],
    ["Vimeo", "https://player.vimeo.com/video/76979871?h=ab12cd"],
    ["Google Drive", "https://drive.google.com/file/d/1a2B3c/view?usp=drivesdk&resourcekey=0-a"],
    ["Google Drive", "https://drive.google.com/file/u/0/d/1a2B3c/preview"],
    ["Google Drive", "https://drive.google.com/open?id=1a2B3c"],
    ["Google Drive", "https://drive.google.com/drive/folders/1a2B3c?usp=sharing"],
    ["Google Drive", "https://drive.google.com/drive/u/0/folders/1a2B3c"],
    ["Google Fotos", "https://photos.app.goo.gl/AbCdEf123"],
    ["Google Fotos", "https://photos.google.com/share/AF1Qip?key=abc"],
    ["Google Fotos", "https://photos.google.com/share/AF1Qip/photo/AF1Qip-b?key=abc"],
    ["Google Fotos", "https://photos.google.com/u/0/photo/AF1Qip"],
  ])("%s: %s", (site, url) => {
    expect(conferirLinkDeVideo(url)).toEqual({ url });
    expect(siteDoVideo({ url })).toBe(site);
    // O navegador lê o mesmo endereço que a conferência leu.
    expect(new URL(url).href).toBe(url);
  });

  it("valem sete sites", () => {
    expect(SITES_DE_VIDEO).toEqual([
      "YouTube",
      "Instagram",
      "TikTok",
      "Facebook",
      "Vimeo",
      "Google Drive",
      "Google Fotos",
    ]);
  });

  it("tira o que o site põe para saber quem mandou, e só isso", () => {
    const conferir = (link: string) => conferirLinkDeVideo(link);
    expect(conferir(`${NO_YOUTUBE}?si=Ab1_c`)).toEqual({ url: NO_YOUTUBE });
    expect(conferir(`${NO_YOUTUBE}?si=Ab1&t=42`)).toEqual({ url: `${NO_YOUTUBE}?t=42` });
    expect(conferir("https://www.instagram.com/reel/C1/?igsh=MWx%3D%3D")).toEqual({
      url: "https://www.instagram.com/reel/C1/",
    });
    expect(conferir("https://instagram.com/p/C1/?utm_source=ig_web&utm_medium=a")).toEqual({
      url: "https://instagram.com/p/C1/",
    });
    expect(conferir("https://www.youtube.com/watch?v=a#outra")).toEqual({
      url: "https://www.youtube.com/watch?v=a",
    });
  });

  it("o rastro do Facebook leva outro endereço e é comprido: sai antes da conferência", () => {
    const url = "https://www.facebook.com/reel/123";
    const deVolta = encodeURIComponent(`https://www.facebook.com/share/${"a".repeat(300)}/`);
    for (const campos of [
      `rdid=Ab1&share_url=${deVolta}`,
      `share_url=${deVolta}#`,
      "__cft__[0]=AZW-a&__tn__=%2CO%2CP-R",
      "__cft__%5B0%5D=AZW-a&__tn__=,O,P-R&mibextid=a",
    ]) {
      expect(conferirLinkDeVideo(`${url}?${campos}`)).toEqual({ url });
      expect(acharLinkDeVideo(`Olha: ${url}?${campos}`)).toEqual({ url });
    }
  });
});

/** No Drive, `/a/<domínio>/` manda para a tela de entrar que o dono do domínio escolheu. */
describe("a organização no endereço do Drive", () => {
  const limpo = "https://drive.google.com/file/d/1a2B3c/view";
  const comOrganizacao = [
    "/a/escola.com/file/d/1a2B3c/view",
    "/A/Escola.COM/file/d/1a2B3c/view",
    "/a/a/file/d/1a2B3c/view",
    "/a/evil.com/a/outra.com/file/d/1a2B3c/view",
    "/a/evil%2Ecom/file/d/1a2B3c/view",
    "/a/evil.com/file/d/1a2B3c/view?hd=evil.com",
  ].map((resto) => `https://drive.google.com${resto}`);

  it.each(comOrganizacao)("sai de %s, digitado, guardado ou recebido", (url) => {
    expect(conferirLinkDeVideo(url)).toEqual({ url: limpo });
    expect(acharLinkDeVideo(url)).toEqual({ url: limpo });
    expect(lerVideos([{ url, nome: "Final" }])).toEqual([{ url: limpo, nome: "Final" }]);
  });

  it.each([
    "/a/evil.com",
    "/a/evil.com/",
    "/a/evil.com?file/d/1a2B3c/view",
    "/a/a/evil.com/file/d/1a2B3c/view",
    "/a/evil.com/a/file/d/1a2B3c/view",
    "/%61/evil.com/file/d/1a2B3c/view",
    "/%2561/evil.com/file/d/1a2B3c/view",
    "/a%2Fevil.com/file/d/1a2B3c/view",
    "/u/0/a/evil.com/file/d/1a2B3c/view",
    "/./a/evil.com/file/d/1a2B3c/view",
    "//a/evil.com/file/d/1a2B3c/view",
    "/file/d/../../a/evil.com",
    "/file/d/%2e%2e/view",
  ])("não é um vídeo: %s", (resto) => {
    const url = `https://drive.google.com${resto}`;
    expect(conferirLinkDeVideo(url)).toEqual({ recusa: "destino" });
    expect(acharLinkDeVideo(url)).toEqual({ recusa: "destino" });
    expect(lerVideos([{ url }])).toEqual([]);
  });
});

describe("link feito para enganar", () => {
  const siteFalso = [
    "https://meusite.com/video",
    "https://youtube.com.meusite.com/watch?v=a",
    "https://meuyoutube.com/watch?v=a",
    "https://meusite.com/youtube.com/watch",
    "https://meusite.com?youtube.com",
    "https://meusite.com#youtube.com/watch",
    "https://meusite.com\\youtube.com/watch",
    // Usuário e senha: quem abre é o que vem depois do @.
    "https://youtube.com@meusite.com/watch?v=a",
    "https://youtube.com:senha@meusite.com/watch",
    "https://eu@youtube.com/watch?v=a",
    "https://youtube.com:8443/watch?v=a",
    "https://youtube.com:443/watch?v=a",
    "https://youtube.com./watch?v=a",
    // Letra parecida: o "о" cirílico, a letra larga e o ponto de outra escrita.
    "https://y\u043eutube.com/watch?v=a",
    "https://\uff59outube.com/watch?v=a",
    "https://youtube\u3002com/watch?v=a",
    "https://xn--yutube-wqf.com/watch?v=a",
    "https://you\u200btube.com/watch?v=a",
    "https://youtube.com\u202e/watch?v=a",
    "https://%79outube.com/watch?v=a",
    "https://l.facebook.com/l.php?u=https%3A%2F%2Fmeusite.com",
    "https://l.instagram.com/?u=https%3A%2F%2Fmeusite.com",
    "https://lm.facebook.com/l.php?u=x",
    "https://docs.google.com/forms/d/e/abc/viewform",
    "https://sites.google.com/view/abc",
    "https://accounts.google.com/ServiceLogin?continue=https://youtube.com",
    "https://constructor/watch",
  ];
  it.each(siteFalso)("o site não vale: %j", (link) => {
    expect(conferirLinkDeVideo(link)).toEqual({ recusa: "site" });
  });

  it.each([
    "javascript:alert(1)//https://youtube.com/watch",
    "data:text/html,<script>",
    "intent://youtube.com/watch#Intent;end",
    "http://youtube.com/watch?v=a",
    "HTTPS//youtube.com/watch",
    "//youtube.com/watch?v=a",
    "https:/youtube.com/watch?v=a",
    "https:///youtube.com/watch?v=a",
    " https://youtube.com/watch?v=a",
    "",
  ])("nem começa como um link: %j", (link) => {
    expect(conferirLinkDeVideo(link)).toEqual({ recusa: "não é link" });
  });

  it.each([
    "https://www.youtube.com/redirect?q=meusite.com",
    "https://www.youtube.com/redirect?event=x&q=https%3A%2F%2Fmeusite.com",
    "https://www.youtube.com/Redirect?q=meusite.com",
    "https://www.youtube.com/%72edirect?q=meusite.com",
    "https://www.youtube.com/%2572edirect?q=meusite.com",
    "https://www.youtube.com//redirect?q=meusite.com",
    "https://www.youtube.com/./redirect?q=meusite.com",
    "https://www.youtube.com/watch/../redirect?q=meusite.com",
    "https://www.youtube.com/watch/%2e%2e/redirect?q=meusite.com",
    "https://www.youtube.com/attribution_link?u=/redirect",
    "https://www.youtube.com/signin?next=abc",
    "https://www.facebook.com/l.php?u=meusite.com",
    "https://www.facebook.com/flx/warn/?u=meusite.com",
    "https://www.facebook.com/sharer/sharer.php?u=meusite.com",
    "https://www.facebook.com/login.php?next=abc",
    "https://www.instagram.com/accounts/login/?next=/reel/a",
    "https://www.tiktok.com/link/v2?aid=1&target=meusite.com",
    "https://drive.google.com/uc?export=download&id=abc",
    "https://drive.google.com/u/0/uc?export=download&id=abc",
    "https://drive.google.com/a/escola.com/uc?id=abc",
    "https://drive.google.com/viewerng/viewer?url=meusite.com",
    "https://www.youtube.com/redirect;a?q=meusite.com",
    "https://www.youtube.com/redirect%20?q=meusite.com",
    "https://www.facebook.com/share.php?u=meusite.com",
    "https://www.facebook.com/v19.0/dialog/share?href=meusite.com",
    "https://www.facebook.com/l.php/videos/1?u=meusite.com",
    "https://www.facebook.com/l/videos/1",
    "https://www.facebook.com/../videos/1",
    "https://drive.google.com/u/0",
    "https://drive.google.com/drive/u/0/uc?id=abc",
    // Do site, mas não é um vídeo.
    "https://www.youtube.com/@futsal",
    "https://www.instagram.com/futsal.br/",
    "https://www.facebook.com/futsal.br",
    "https://www.tiktok.com/@futsal.br",
    // Portas que este app não conhece: basta levar outro endereço dentro.
    "https://www.tiktok.com/nova?ir=https%3A%2F%2Fmeusite.com",
    "https://www.tiktok.com/nova?ir=https%253A%252F%252Fmeusite.com",
    "https://www.tiktok.com/nova?ir=%2F%2Fmeusite.com",
    "https://www.youtube.com/watch?v=a&ir=https%253A%252F%252Fmeusite.com",
    "https://www.youtube.com/watch?v=a&ir=%2F%2Fmeusite.com",
    "https://photos.app.goo.gl/?link=https://meusite.com",
    // A página inicial não é um vídeo.
    "https://www.youtube.com",
    "https://www.youtube.com/",
    "https://www.youtube.com/?v=abc",
    // O que não se vê, e o que cada leitor de endereço entende a seu modo.
    "https://youtu.be/abc\u0000def",
    "https://youtu.be/abc\ndef",
    "https://youtu.be/abc\tdef",
    "https://youtu.be/abc\u200bdef",
    "https://youtu.be/abc\u202edef",
    "https://youtu.be/abc def",
    "https://youtu.be/abc\\def",
    "https://youtu.be\\@meusite.com",
    'https://youtu.be/abc"onclick="x',
    "https://youtu.be/<script>",
  ])("o site vale, e o destino não: %j", (link) => {
    expect(conferirLinkDeVideo(link)).toEqual({ recusa: "destino" });
  });

  it("não passa do limite", () => {
    const comTamanho = (tamanho: number) => `https://youtu.be/${"a".repeat(tamanho - 17)}`;
    const cheio = comTamanho(LIMITES.linkDoVideo);
    expect(conferirLinkDeVideo(cheio)).toEqual({ url: cheio });
    expect(conferirLinkDeVideo(comTamanho(LIMITES.linkDoVideo + 1))).toEqual({
      recusa: "comprido",
    });
  });
});

describe("o que se cola", () => {
  const achado = { url: NO_YOUTUBE };

  it.each([
    ["o link", NO_YOUTUBE],
    ["com espaços em volta", `  ${NO_YOUTUBE} \n`],
    ["sem o https", "youtu.be/dQw4w9WgXcQ"],
    ["com http", "http://youtu.be/dQw4w9WgXcQ"],
    ["em maiúsculas no começo", "HTTPS://YouTu.be/dQw4w9WgXcQ"],
    ["no meio da conversa", `Olha isso:\n${NO_YOUTUBE}\nTreina hoje!`],
    ["colado na palavra de antes", `vídeo:${NO_YOUTUBE}`],
    ["no fim da frase", `Veja (${NO_YOUTUBE}).`],
    ["sem https no fim da frase", "Veja (youtu.be/dQw4w9WgXcQ), depois me diz."],
    ["em negrito do WhatsApp", `*${NO_YOUTUBE}*`],
    ["entre sinais de um e-mail", `<${NO_YOUTUBE}>`],
    ["com emoji colado", `👉${NO_YOUTUBE}👏👏`],
    ["com marcas que não se veem", `\u200e\ufeff${NO_YOUTUBE}\u200b\u2060`],
    ["com o rastro de quem mandou", `${NO_YOUTUBE}?si=ZxY-1`],
    ["depois de um site que não vale", `https://meusite.com e ${NO_YOUTUBE}`],
    ["antes de outro", `${NO_YOUTUBE} https://youtu.be/outro`],
    ["colado na palavra de antes, sem https", "vídeo:youtu.be/dQw4w9WgXcQ"],
    ["separado do outro só por vírgula", `${NO_YOUTUBE},https://youtu.be/outro`],
    ["separado por vírgula, sem https", "youtu.be/dQw4w9WgXcQ,youtu.be/outro"],
    ["riscado no WhatsApp", `~${NO_YOUTUBE}~`],
    ["riscado, sem https", "~youtu.be/dQw4w9WgXcQ~"],
  ])("%s", (_, colado) => {
    expect(acharLinkDeVideo(colado)).toEqual(achado);
  });

  it("a mensagem que o Instagram monta", () => {
    const mensagem =
      "Veja o reel de Futsal Brasil (@futsal.br): “Jogada ensaiada de escanteio 😮”\n\n" +
      "https://www.instagram.com/reel/C1a2b3/?igsh=MTIz";
    expect(acharLinkDeVideo(mensagem)).toEqual({ url: "https://www.instagram.com/reel/C1a2b3/" });
  });

  it("letra com acento no endereço vira o código que o navegador usa", () => {
    expect(acharLinkDeVideo("https://www.facebook.com/joão/videos/12/")).toEqual({
      url: "https://www.facebook.com/jo%C3%A3o/videos/12/",
    });
  });

  it("o sublinhado e o traço do fim são do vídeo", () => {
    for (const url of ["https://youtu.be/dQw4w9WgXc_", "https://youtu.be/dQw4w9WgXc-"]) {
      expect(acharLinkDeVideo(url)).toEqual({ url });
    }
  });

  it.each([
    ["", "vazio"],
    [" \n\u200b", "vazio"],
    ["olha que legal", "não é link"],
    ["fulano@site.com", "não é link"],
    ["javascript:alert(1)", "não é link"],
    ["https://meusite.com/video", "site"],
    ["meusite.com/video", "site"],
    ["https://youtube.com@meusite.com/a", "site"],
    ["youtube.com@meusite.com/a", "site"],
    ["https://y\u043eutube.com/watch?v=a", "site"],
    ["https://www.youtube.com", "destino"],
    ["https://www.youtube.com/redirect?q=meusite.com", "destino"],
    [`https://youtu.be/${"a".repeat(LIMITES.linkDoVideo)}`, "comprido"],
  ])("%j: %s", (colado, recusa) => {
    expect(acharLinkDeVideo(colado)).toEqual({ recusa });
  });

  it("o que se acha passa na mesma conferência de quem recebe", () => {
    for (const colado of ["http://m.youtube.com/watch?v=a&si=b", "fb.watch/a_b/", NO_YOUTUBE]) {
      const lido = acharLinkDeVideo(colado) as { url: string };
      expect(conferirLinkDeVideo(lido.url)).toEqual(lido);
      expect(new URL(lido.url).href).toBe(lido.url);
    }
  });

  it("não trava com uma mensagem enorme", () => {
    const antes = Date.now();
    for (const trecho of ["a.", "https://", "youtu.be/", "a.a ", "%25", "(((", "-", ")", "a:-"]) {
      acharLinkDeVideo(trecho.repeat(100_000));
      acharLinkDeVideo(`https://youtu.be/a${trecho.repeat(100_000)}b`);
    }
    expect(Date.now() - antes).toBeLessThan(5000);
  });

  it("acha o link no começo de um texto enorme, e nunca guarda um pela metade", () => {
    expect(acharLinkDeVideo(`${NO_YOUTUBE} ${"a ".repeat(100_000)}`)).toEqual(achado);
    for (let antes = 9_960; antes <= 10_010; antes++) {
      const lido = acharLinkDeVideo(`${"a".repeat(antes)} ${NO_YOUTUBE} ${"b ".repeat(500)}`);
      expect([achado, { recusa: "não é link" }]).toContainEqual(lido);
    }
  });
});

describe("os vídeos de uma tática de fora", () => {
  const TATICA = criarTatica({ id: "a", nome: "Saída", tipo: "Rotação", formacao: "3-1" });
  const bom = { url: NO_YOUTUBE, nome: "Final" };

  it("vêm iguais, na ordem", () => {
    const videos = [bom, { url: "https://vimeo.com/1" }];
    expect(lerTatica({ ...TATICA, videos })).toEqual({ ...TATICA, videos });
  });

  it("a tática de antes de haver vídeo continua sem o campo", () => {
    expect(lerTatica(TATICA)).toEqual(TATICA);
    expect(lerTatica(TATICA)).not.toHaveProperty("videos");
  });

  it.each([
    ["nulo", null],
    ["um texto", "https://youtu.be/a"],
    ["um objeto", { 0: bom }],
    ["lista de nada", [null, 1, "a", [], {}]],
    ["sem endereço", [{ nome: "Final" }]],
    ["endereço que não é texto", [{ url: [NO_YOUTUBE] }]],
    ["endereço de fora da lista", [{ url: "https://meusite.com/a" }]],
    ["código no lugar do endereço", [{ url: "javascript:alert(1)" }]],
  ])("%s não faz a tática sumir: ela abre sem vídeo", (_, videos) => {
    expect(lerTatica({ ...TATICA, videos })).toEqual(TATICA);
  });

  it("o ruim fica de fora sozinho, e o repetido também", () => {
    expect(lerVideos([{ url: "https://meusite.com/a" }, bom, { ...bom, nome: "Outro" }])).toEqual([
      bom,
    ]);
  });

  it("nunca passa do limite, nem de vídeos nem de letras no nome", () => {
    const muitos = Array.from({ length: 9 }, (_, i) => ({
      url: `https://youtu.be/${i}`,
      nome: "a".repeat(LIMITES.nomeDoVideo + 5),
    }));
    const lidos = lerVideos(muitos);
    expect(lidos).toHaveLength(LIMITES.videos);
    expect(lidos[0]!.nome).toHaveLength(LIMITES.nomeDoVideo);
  });

  it("o nome perde o que mexe na tela, e o que não se vê é como nenhum", () => {
    expect(montarVideo(NO_YOUTUBE, " Final\u202e\ndo ano\u0007 ")).toEqual({
      url: NO_YOUTUBE,
      nome: "Final do ano",
    });
    expect(lerVideos([{ url: NO_YOUTUBE, nome: "\u200b" }])).toEqual([{ url: NO_YOUTUBE }]);
    expect(lerVideos([{ url: NO_YOUTUBE, nome: 7 }])).toEqual([{ url: NO_YOUTUBE }]);
  });
});

it("quem não deu nome vê o número do vídeo", () => {
  expect(nomearVideo({ url: NO_YOUTUBE }, 2)).toBe("Vídeo 3");
  expect(nomearVideo({ url: NO_YOUTUBE, nome: "Final" }, 2)).toBe("Final");
});
