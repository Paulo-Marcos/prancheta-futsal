import { contarPassosMudados } from "@/dominio/jogada/edicao";
import type { Tatica } from "@/dominio/tatica/tatica";

/** Diz o que se perde ao sair, contando passos quando foi só isso que mudou. */
export function fraseDaSaida(antes: Tatica, depois: Tatica, nova: boolean): string {
  if (nova) return `${depois.nome} ainda não foi salva.`;
  const pares = depois.variantes.map((variante, i) => ({
    antes: antes.variantes[i]?.desenho,
    depois: variante.desenho,
  }));
  const soPassos = pares.every(
    (par) => par.antes && JSON.stringify(par.antes.inicio) === JSON.stringify(par.depois.inicio),
  );
  if (!soPassos) return `As mudanças em ${depois.nome} ainda não foram salvas.`;
  const quantos = pares.reduce(
    (soma, par) => soma + contarPassosMudados(par.antes!, par.depois),
    0,
  );
  return `Você mudou ${quantos} ${quantos === 1 ? "passo" : "passos"} de ${depois.nome}.`;
}
