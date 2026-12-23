import { LIMITES } from "./limites";
import { cortarTexto, limparLinha, limparTexto, tirarInvisiveis } from "./textos";

export type Video = {
  /** Sempre `https`, num dos endereços de `ENDERECOS`. */
  url: string;
  nome?: string;
};

/**
 * Os únicos sites que abrem, letra por letra: uma tática recebida é escrita por qualquer um. Os
 * endereços são os que cada site põe no link ao compartilhar. O porquê está no ADR 0010.
 */
const ENDERECOS = {
  YouTube: ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"],
  Instagram: ["instagram.com", "www.instagram.com", "m.instagram.com"],
  TikTok: ["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"],
  Facebook: [
    "facebook.com",
    "www.facebook.com",
    "m.facebook.com",
    "web.facebook.com",
    "pt-br.facebook.com",
    "fb.watch",
  ],
  Vimeo: ["vimeo.com", "www.vimeo.com", "player.vimeo.com"],
  "Google Drive": ["drive.google.com"],
  "Google Fotos": ["photos.google.com", "photos.app.goo.gl"],
} as const;
export const SITES_DE_VIDEO = Object.keys(ENDERECOS);
const SITE_DO_ENDERECO = new Map<string, string>(
  Object.entries(ENDERECOS).flatMap(([site, enderecos]) => enderecos.map((este) => [este, site])),
);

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
  if (!SITE_DO_ENDERECO.has(endereco)) return { recusa: "site" };
  if (!SO_DE_ENDERECO.test(resto) || saiDoSite(resto)) return { recusa: "destino" };
  const url = `https://${endereco}${tirarRastro(resto)}`;
  return url.length > LIMITES.linkDoVideo ? { recusa: "comprido" } : { url };
}

/** As páginas desses sites que levam a outro, pedem senha ou baixam arquivo. */
const PORTAS = new Set(
  (
    "redirect attribution_link url signin login logout log_in accounts oauth l lsr flx r link linkshim " +
    "sharer dialog uc viewer viewerng auth_warmup"
  ).split(" "),
);
/** Outro endereço dentro deste, ou uma pasta que volta atrás para esconder a verdadeira. */
const OUTRO_ENDERECO = /https?:|\/\/|\\|\/\.{1,2}(?:[/?#]|$)/;

function saiDoSite(resto: string): boolean {
  // O Drive repete tudo depois de `/u/0/`, a conta, e de `/a/escola.com/`, a organização.
  const aberto = abrirCodigos(resto)
    .toLowerCase()
    .replace(/^(?:\/u\/\d+|\/a\/[^/?#]+)+(?=\/)/, "");
  const [, pasta = ""] = /^\/([^/?#.]*)/.exec(aberto) ?? [];
  // Sem pasta é a página inicial do site, que não é um vídeo.
  return pasta === "" || PORTAS.has(pasta) || OUTRO_ENDERECO.test(aberto);
}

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

/** O que o site acrescenta para saber quem mandou. Muda a cada vez: sem tirar, o repetido parece outro. */
const RASTRO = /^(?:si|igsh|igshid|fbclid|mibextid)=/i;

function tirarRastro(resto: string): string {
  const [, pasta = "", busca = "", trecho = ""] =
    /^([^?#]*)(?:\?([^#]*))?(#.*)?$/.exec(resto) ?? [];
  const campos = busca.split("&").filter((campo) => campo !== "" && !RASTRO.test(campo));
  return pasta + (campos.length > 0 ? `?${campos.join("&")}` : "") + trecho;
}

/** Acha o vídeo no que a pessoa colou, que pode ser a mensagem inteira. Vale o primeiro que serve. */
export function acharLinkDeVideo(colado: string): LinkConferido {
  let recusa: Recusa = tirarInvisiveis(colado) === "" ? "vazio" : "não é link";
  for (const pedaco of limparTexto(colado).split(/\s+/)) {
    const link = lerPedaco(tirarInvisiveis(pedaco));
    if (link === null) continue;
    const lido = conferirLinkDeVideo(link);
    if ("url" in lido) return lido;
    if (recusa === "não é link") recusa = lido.recusa;
  }
  return { recusa };
}

const COM_HTTP = /https?:(\/\/.*)$/i;
/** "youtu.be/abc": o que se copia da barra do navegador vem sem o começo. */
const SEM_HTTP = /^[^\p{L}\p{N}]*((?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?:[/?#:@].*)?)$/u;
const SOBRA_DO_FIM = /[)\].,;:!?'"*>»”’…]+$/u;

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
  return SITE_DO_ENDERECO.get(PARTES.exec(url)?.[1] ?? "") ?? "navegador";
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
