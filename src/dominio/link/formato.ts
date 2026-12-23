import {
  PECAS,
  VERSAO_DO_DESENHO,
  type Bola,
  type Desenho,
  type Movimento,
  type Passo,
  type Peca,
  type Posicao,
  type Variante,
  parteDe,
} from "../jogada/jogada";
import { PARTES, type Parte } from "../quadra/medidas";
import { MAXIMO_DE_PASSOS } from "../jogada/validarDesenho";
import { LIMITES } from "../tatica/limites";
import type { Tatica } from "../tatica/tatica";
import type { Video } from "../tatica/videos";
import type { Fio } from "./compressao";
import { criarEscriba, type Escriba } from "./escriba";

/**
 * O que um link pode trazer são os limites dos campos do app, e a conferência acontece enquanto se lê: um
 * link feito para travar o celular para no primeiro excesso.
 */
export { LIMITES };

/** A tática que veio de alguém continua a mesma quando segue adiante. */
export function idDeOrigem({ id, origem }: Tatica): string {
  return origem ?? id;
}

/**
 * O formato é descrito uma vez só. Quem escreve passa os valores e os recebe de volta; quem lê não
 * passa nada e recebe os que estavam no link. Assim as duas pontas não têm como divergir. Sem a parte
 * da quadra é a versão 1, em que toda tática é de ataque; sem os vídeos, a 2.
 */
export function percorrerTatica(
  fio: Fio,
  tatica?: Tatica,
  { comParte = true, comVideos = true } = {},
): Tatica {
  const escriba = criarEscriba(fio);
  const { texto, numero, ponto, lista } = escriba;
  // A ordem dos campos é a do link: mudar uma linha de lugar muda o formato.
  const id = texto(tatica && idDeOrigem(tatica), LIMITES.id);
  const nome = texto(tatica?.nome, LIMITES.nome);
  const tipo = texto(tatica?.tipo, LIMITES.tipo);
  const sistema = texto(tatica?.sistema, LIMITES.sistema);
  const orientacao = texto(tatica?.texto, LIMITES.orientacao);
  const passo = numero("capa", tatica?.capa.passo, MAXIMO_DE_PASSOS);
  const capa = { passo, canto: ponto("capa", tatica?.capa.canto) };
  const parte = comParte ? percorrerParte(escriba, tatica) : "ataque";
  const [principal, ...outras] = lista("variantes", tatica?.variantes, LIMITES.variantes, (v) =>
    percorrerVariante(escriba, parte, v),
  );
  if (!principal) throw new Error("A tática precisa de pelo menos uma variante.");
  const videos = comVideos
    ? lista("videos", tatica?.videos, LIMITES.videos, (video) => percorrerVideo(escriba, video))
    : [];
  return {
    id,
    nome,
    tipo,
    ...(sistema && { sistema }),
    ...(orientacao && { texto: orientacao }),
    ...(videos.length > 0 && { videos }),
    capa,
    variantes: [principal, ...outras],
  };
}

/** Quem confere o endereço é `lerTatica`, com o resto. */
function percorrerVideo({ texto }: Escriba, video?: Video): Video {
  const url = texto(video?.url, LIMITES.linkDoVideo);
  const nome = texto(video?.nome, LIMITES.nomeDoVideo);
  return { url, ...(nome && { nome }) };
}

/** É uma só para a tática: as variantes dela mostram a mesma parte da quadra. */
function percorrerParte({ numero }: Escriba, tatica?: Tatica): Parte {
  const daqui = tatica && PARTES.indexOf(parteDe(tatica.variantes[0].desenho));
  return PARTES[numero("parte", daqui, PARTES.length - 1)]!;
}

function percorrerVariante(escriba: Escriba, parte: Parte, variante?: Variante): Variante {
  const { texto } = escriba;
  const id = texto(variante?.id, LIMITES.id);
  const nome = texto(variante?.nome, LIMITES.nomeDaVariante);
  const quandoUsar = texto(variante?.quandoUsar, LIMITES.quandoUsar);
  return { id, nome, quandoUsar, desenho: percorrerDesenho(escriba, parte, variante?.desenho) };
}

function percorrerDesenho(escriba: Escriba, parte: Parte, desenho?: Desenho): Desenho {
  const { lista, peca, ponto } = escriba;
  escriba.esvaziarQuadra();
  // A ordem das peças é a em que elas são desenhadas, umas sobre as outras.
  const pecas = lista("pecas", entradas(desenho?.inicio.pecas), PECAS.length, (dela) => {
    const [quem] = peca(dela?.[0]);
    return [quem, ponto(quem, dela?.[1])] as const;
  });
  const bola = percorrerBola(escriba, desenho?.inicio.bola);
  const passos = lista("passos", desenho?.passos, MAXIMO_DE_PASSOS, (passo) =>
    percorrerPasso(escriba, passo),
  );
  const inicio = { pecas: Object.fromEntries(pecas), bola };
  return { versao: VERSAO_DO_DESENHO, ...(parte !== "ataque" && { parte }), inicio, passos };
}

function percorrerPasso(escriba: Escriba, passo?: Passo): Passo {
  const { lista, peca, ponto } = escriba;
  const movimentos = lista("movimentos", entradas(passo?.movimentos), PECAS.length, (dela) => {
    const [quem, emCurva] = peca(dela?.[0], dela?.[1].via !== undefined);
    const via = emCurva ? ponto("curva", dela?.[1].via) : undefined;
    const ate = ponto(quem, dela?.[1].ate);
    return [quem, (via ? { via, ate } : { ate }) satisfies Movimento] as const;
  });
  const bola = percorrerBola(escriba, passo?.bola);
  const bloqueia = escriba.numero("bloqueio", passo && indice(passo.bloqueio), PECAS.length);
  // Pode ser peça que não bloqueia: quem recusa é `lerTatica`, com o resto.
  const bloqueio = PECAS[bloqueia - 1] as Posicao | undefined;
  const texto = escriba.texto(passo?.texto, LIMITES.textoDoPasso);
  return { texto, movimentos: Object.fromEntries(movimentos), bola, ...(bloqueio && { bloqueio }) };
}

function percorrerBola({ numero, ponto }: Escriba, bola?: Bola): Bola {
  const solta = typeof bola === "string" ? undefined : bola;
  const dono = numero("bola", typeof bola === "string" ? indice(bola) : 0, PECAS.length);
  return PECAS[dono - 1] ?? ponto("bola", solta);
}

/** Zero é ninguém. */
function indice(peca: Peca | undefined): number {
  return peca === undefined ? 0 : PECAS.indexOf(peca) + 1;
}

function entradas<T>(porPeca: Partial<Record<Peca, T>> | undefined): [Peca, T][] | undefined {
  return porPeca && (Object.entries(porPeca) as [Peca, T][]);
}
