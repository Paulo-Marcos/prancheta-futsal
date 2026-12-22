import { escreverLink, lerLink } from "@/dominio/link/link";
import { TATICAS_DE_EXEMPLO } from "./taticas";

const SITE = "https://paulo-marcos.github.io/prancheta-futsal";

it.each(TATICAS_DE_EXEMPLO.map((tatica) => [tatica.nome, tatica] as const))(
  "%s vai e volta igual, num link curto",
  (_, tatica) => {
    const link = SITE + escreverLink(tatica);
    expect(lerLink(link.split("#")[1]!)).toEqual({ tatica });
    expect(link.length).toBeLessThan(600);
  },
);
