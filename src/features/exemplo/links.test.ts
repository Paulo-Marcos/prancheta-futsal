import { escreverLink, lerLink } from "@/dominio/link/link";
import { TATICAS_DE_EXEMPLO } from "./taticas";

const SITE = "https://paulo-marcos.github.io/prancheta-futsal";
/** Na defesa e na inteira se movem até 10 peças por passo, com G e os marcadores: o dobro das de ataque. */
const LIMITE = { ataque: 600, comTodosEmQuadra: 800 };

it.each(TATICAS_DE_EXEMPLO.map((tatica) => [tatica.nome, tatica] as const))(
  "%s vai e volta igual, num link curto",
  (_, tatica) => {
    const link = SITE + escreverLink(tatica);
    const { parte } = tatica.variantes[0].desenho;
    expect(lerLink(link.split("#")[1]!)).toEqual({ tatica });
    expect(link.length).toBeLessThan(parte ? LIMITE.comTodosEmQuadra : LIMITE.ataque);
  },
);
