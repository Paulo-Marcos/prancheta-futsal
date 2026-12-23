import { LIMITES } from "./limites";
import { cortarTexto, limparLinha, limparTexto, tirarInvisiveis } from "./textos";

export type Video = {
  /** Sempre `https`, num dos endereços de `LUGARES`. */
  url: string;
  nome?: string;
};

type Lugar = {
  site: string;
  enderecos: readonly string[];
  /** Os caminhos que abrem um vídeo: `:id` é o código dele, e `:nome`, de quem o pôs. */
  caminhos: readonly string[];
};

/**
 * Os únicos sites que abrem, letra por letra, e neles só o que é vídeo: uma tática recebida é escrita por
 * qualquer um, e esses sites têm páginas que levam a outro. O porquê está no ADR 0010.
 */
const LUGARES: readonly Lugar[] = [
  {
    site: "YouTube",
    enderecos: ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"],
    caminhos: ["/watch", "/playlist", "/(shorts|live|embed|clip|v|watch)/:id"],
  },
  { site: "YouTube", enderecos: ["youtu.be"], caminhos: ["/:id"] },
  {
    site: "Instagram",
    enderecos: ["instagram.com", "www.instagram.com", "m.instagram.com"],
    caminhos: [
      "/(p|reel|reels|tv|share|s)/:id",
      "/share/(p|reel|v)/:id",
      "/:nome/(p|reel|tv)/:id",
      "/stories/:nome/:id",
    ],
  },
  {
    site: "TikTok",
    enderecos: ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "lite.tiktok.com"],
    caminhos: ["/:nome/(video|photo)/:id", "/t/:id", "/v/:id.html", "/embed/:id", "/embed/v2/:id"],
  },
  { site: "TikTok", enderecos: ["vm.tiktok.com", "vt.tiktok.com"], caminhos: ["/:id"] },
  {
    site: "Facebook",
    enderecos: [
      "facebook.com",
      "www.facebook.com",
      "m.facebook.com",
      "web.facebook.com",
      "mbasic.facebook.com",
      "pt-br.facebook.com",
    ],
    caminhos: [
      "/watch",
      "/watch/live",
      "/(video|story|permalink).php",
      "/(reel|share)/:id",
      "/share/(v|r|p)/:id",
      "/:nome/(videos|posts)/:id",
      "/:nome/(videos|posts)/:nome/:id",
      "/groups/:nome/(posts|permalink)/:id",
    ],
  },
  { site: "Facebook", enderecos: ["fb.watch"], caminhos: ["/:id", "/v/:id"] },
  {
    site: "Vimeo",
    enderecos: ["vimeo.com", "www.vimeo.com"],
    caminhos: [
      "/[0-9]+",
      "/[0-9]+/:id",
      "/channels/:nome/:id",
      "/groups/:nome/videos/:id",
      "/(showcase|album)/:id",
      "/(showcase|album)/:id/video/:id",
      "/event/:id",
      "/event/:id/:id",
    ],
  },
  { site: "Vimeo", enderecos: ["player.vimeo.com"], caminhos: ["/video/:id"] },
  {
    site: "Google Drive",
    enderecos: ["drive.google.com"],
    caminhos: [
      "/file(/u/[0-9]+)?/d/:id(/(view|edit|preview))?",
      "/open",
      "/drive(/mobile)?(/u/[0-9]+)?/folders/:id",
    ],
  },
  {
    site: "Google Fotos",
    enderecos: ["photos.google.com"],
    caminhos: ["(/u/[0-9]+)?/(share|photo|album)/:id(/photo/:id)?"],
  },
  { site: "Google Fotos", enderecos: ["photos.app.goo.gl"], caminhos: ["/:id"] },
];

/**
 * Num nome cabe letra com acento, que vai em código. Outro sinal em código, não: quem abre pode ler `%2F` como
 * barra. No Facebook, `/l/` e as páginas `.php` levam a outro site com o que vier depois.
 */
const NOME = "(?!l/|[^/]*[.]php)(?:[\\w@]|%[89a-f][0-9a-f]|%40)(?:[\\w.~@-]|%[89a-f][0-9a-f]|%40)*";

function montarForma(caminhos: readonly string[]): RegExp {
  const formas = caminhos.map((caminho) =>
    caminho.replace(/[.]/g, "[.]").replace(/:id/g, "[\\w-]+").replace(/:nome/g, NOME),
  );
  return new RegExp(`^(?:${formas.join("|")})/?$`, "i");
}

const LUGAR_DO_ENDERECO = new Map(
  LUGARES.flatMap(({ site, enderecos, caminhos }) => {
    const lugar = { site, forma: montarForma(caminhos) };
    return enderecos.map((endereco) => [endereco, lugar] as const);
  }),
);
export const SITES_DE_VIDEO = [...new Set(LUGARES.map(({ site }) => site))];

/** Por que um link não serve. "destino" é o de um site que vale, mas que não abre um vídeo dele. */
export type Recusa = "vazio" | "não é link" | "site" | "destino" | "comprido";
export type LinkConferido = { url: string } | { recusa: Recusa };

/** O endereço termina na primeira destas, e na barra invertida, que o navegador lê como barra. */
const PARTES = /^https:\/\/([^/?#\\]*)([^]*)$/i;
/** Os sinais que um endereço pode ter. Fora deles há o que não se vê e o que cada leitor entende a seu modo. */
const SO_DE_ENDERECO = /^[\w\-.~:/?#[\]@!$&'()*+,;=%]*$/;

/**
 * A conferência de todo link de vídeo: o digitado, o do aparelho e o recebido. Lê o endereço à mão porque o
 * `URL` do React Native no Android e no iPhone não segue o padrão, e aceitaria o que o navegador lê de outro jeito.
 */
export function conferirLinkDeVideo(link: string): LinkConferido {
  const [, escrito = "", resto = ""] = PARTES.exec(link) ?? [];
  if (!escrito) return { recusa: "não é link" };
  const endereco = escrito.toLowerCase();
  // Usuário, senha, porta e letra parecida ficam no endereço, e nenhum deles está na lista.
  const lugar = LUGAR_DO_ENDERECO.get(endereco);
  if (!lugar) return { recusa: "site" };
  if (!SO_DE_ENDERECO.test(resto)) return { recusa: "destino" };
  const { caminho, final } = enxugar(endereco === "drive.google.com" ? tirarDominio(resto) : resto);
  if (!lugar.forma.test(caminho) || OUTRO_ENDERECO.test(abrirCodigos(final))) {
    return { recusa: "destino" };
  }
  const url = `https://${endereco}${caminho}${final}`;
  return url.length > LIMITES.linkDoVideo ? { recusa: "comprido" } : { url };
}

/**
 * No Drive, `/a/escola.com/` diz a organização, e manda quem não entrou para a tela de senha que o dono daquele
 * domínio escolheu. O arquivo abre sem isso.
 */
const tirarDominio = (resto: string) => resto.replace(/^(?:\/a\/[^/?#]+)+(?=\/)/i, "");

/** Um endereço dentro do outro: é assim que um site leva a outro. */
const OUTRO_ENDERECO = /https?:|\/\/|\\/i;

/** `%2F` vira `/`. Mais de uma vez, porque um redirecionamento também abre o que veio dobrado. */
function abrirCodigos(texto: string): string {
  let aberto = texto;
  for (let vez = 0; vez < 3; vez++) {
    aberto = aberto.replace(/%([0-9a-f]{2})/gi, (_, codigo: string) =>
      String.fromCharCode(parseInt(codigo, 16)),
    );
  }
  return aberto;
}

/**
 * O que o site acrescenta para saber quem mandou. Muda a cada vez: sem tirar, o repetido parece outro. O do
 * Facebook é comprido e leva outro endereço dentro. O `hd` diz a organização, como o `/a/`, e sai por garantia.
 */
const RASTRO =
  /^(?:si|igsh|igshid|fbclid|mibextid|rdid|share_url|__tn__|__cft__(?:\[|%5B)[^=]*|utm_\w+|hd)=/i;

/** O caminho, e o que sobra depois dele sem o rastro. Do trecho com `#` só vale o tempo em que o vídeo começa. */
function enxugar(resto: string) {
  const [, caminho = "", busca = "", trecho = ""] =
    /^([^?#]*)(?:\?([^#]*))?(#.*)?$/.exec(resto) ?? [];
  const campos = busca.split("&").filter((campo) => campo !== "" && !RASTRO.test(campo));
  const tempo = /^#t=\w+$/.test(trecho) ? trecho : "";
  return { caminho, final: (campos.length > 0 ? `?${campos.join("&")}` : "") + tempo };
}

/** Mais que uma mensagem inteira. O tempo de procurar cresce com o quadrado do tamanho. */
const MAXIMO_COLADO = 10_000;
/** Entre dois links pode haver só uma vírgula. Dentro de um, ela pode ser dele. */
const ENTRE_PEDACOS = /\s+|,(?=https?:\/\/|(?:[\p{L}\p{N}][\p{L}\p{N}-]*\.)+\p{L}{2,}\/)/iu;

/** Acha o vídeo no que a pessoa colou, que pode ser a mensagem inteira. Vale o primeiro que serve. */
export function acharLinkDeVideo(colado: string): LinkConferido {
  let recusa: Recusa = tirarInvisiveis(colado) === "" ? "vazio" : "não é link";
  const pedacos = limparTexto(colado.slice(0, MAXIMO_COLADO)).split(ENTRE_PEDACOS);
  // O corte pode cair no meio de um link, que abriria outro vídeo.
  if (colado.length > MAXIMO_COLADO && pedacos.length > 1) pedacos.pop();
  for (const pedaco of pedacos) {
    const link = lerPedaco(tirarInvisiveis(pedaco));
    if (link === null) continue;
    const lido = conferirLinkDeVideo(link);
    if ("url" in lido) return lido;
    if (recusa === "não é link") recusa = lido.recusa;
  }
  return { recusa };
}

const COM_HTTP = /https?:(\/\/.*)$/i;
/** "youtu.be/abc", ou "vídeo:youtu.be/abc": o que se copia da barra do navegador vem sem o começo. */
const SEM_HTTP =
  /^[^\p{L}\p{N}]*(?:[\p{L}\p{N}]+:[^\p{L}\p{N}]*)?((?:[\p{L}\p{N}][\p{L}\p{N}-]*\.)+\p{L}{2,}(?:[/?#:@].*)?)$/u;
const SOBRA_DO_FIM = /[)\].,;:!?'"*~>»”’…]+$/u;

/** O endereço que há num pedaço sem espaços, sempre com `https`. Nulo se não há nenhum. */
function lerPedaco(pedaco: string): string | null {
  const [, depois] = COM_HTTP.exec(pedaco) ?? [];
  const [, solto] = SEM_HTTP.exec(pedaco.replace(SOBRA_DO_FIM, "")) ?? [];
  const achado = depois ?? (solto && `//${solto}`);
  if (!achado) return null;
  // Um emoji ou outro sinal colado no fim não é do endereço. Letra com acento é, e o navegador a escreve assim.
  const [inteiro = ""] = /^[!-~\p{L}\p{M}\p{N}]+/u.exec(achado) ?? [];
  const [, endereco = "", resto = ""] =
    /^(\/\/[^/?#\\]*)(.*)$/.exec(inteiro.replace(SOBRA_DO_FIM, "")) ?? [];
  return `https:${endereco}${resto.replace(/[^!-~]+/gu, encodeURIComponent)}`;
}

/** O nome do site, para dizer onde o vídeo abre. */
export function siteDoVideo({ url }: Video): string {
  return LUGAR_DO_ENDERECO.get(PARTES.exec(url)?.[1] ?? "")?.site ?? "navegador";
}

/** Quem não deu nome vê o número. */
export function nomearVideo({ nome }: Video, indice: number): string {
  return nome ?? `Vídeo ${indice + 1}`;
}

/** Pronto para entrar na tática: o nome que não se vê é como nenhum. */
export function montarVideo(url: string, nome: string): Video {
  const limpo = cortarTexto(limparLinha(nome), LIMITES.nomeDoVideo).trimEnd();
  return { url, ...(limpo && { nome: limpo }) };
}

/**
 * Os vídeos de uma tática de fora. O que não serve fica de fora sozinho: por causa dele, a tática inteira não
 * pode sumir da lista nem deixar de abrir.
 */
export function lerVideos(valor: unknown): Video[] {
  if (!Array.isArray(valor)) return [];
  const bons = new Map<string, Video>();
  for (const este of valor as unknown[]) {
    if (typeof este !== "object" || este === null) continue;
    const { url, nome } = este as Record<string, unknown>;
    const lido = typeof url === "string" ? conferirLinkDeVideo(url) : null;
    if (!lido || !("url" in lido) || bons.has(lido.url)) continue;
    bons.set(lido.url, montarVideo(lido.url, typeof nome === "string" ? nome : ""));
    if (bons.size === LIMITES.videos) break;
  }
  return [...bons.values()];
}
