import { ehAdversario, type Desenho, type Peca } from "@/dominio/jogada/jogada";
import { quadroApos } from "@/dominio/jogada/quadro";
import { rastrosDoPasso } from "@/dominio/jogada/rastro";
import { comprimento } from "@/dominio/jogada/trajetoria";
import { problemasDoDesenho } from "@/dominio/jogada/validarDesenho";
import { distancia, type Ponto } from "@/dominio/quadra/medidas";
import { TATICAS_DE_EXEMPLO } from "./taticas";

const ESPACO_MINIMO_EM_METROS = 1.6;

const variantes = TATICAS_DE_EXEMPLO.flatMap((tatica) =>
  tatica.variantes.map((variante) => ({
    ...variante,
    nome: `${tatica.nome}, ${variante.nome}`,
  })),
);

describe.each(variantes)("$nome", ({ desenho, quandoUsar }) => {
  it("passa na validação de quem lê de fora", () => {
    expect(problemasDoDesenho(JSON.parse(JSON.stringify(desenho)))).toEqual([]);
  });

  it("deixa cada peça nossa legível ao fim de todo passo", () => {
    expect(encostos(desenho)).toEqual([]);
  });

  it("deixa espaço para a seta de todo passe e chute", () => {
    const caminhos = desenho.passos.flatMap((_, i) =>
      rastrosDoPasso(desenho, i + 1, "E").filter((rastro) => rastro.peca === "bola"),
    );
    expect(caminhos.length).toBeGreaterThan(0);
    for (const { pontos } of caminhos) expect(comprimento(pontos)).toBeGreaterThan(1.4);
  });

  it("diz quando usar e explica cada passo", () => {
    expect(quandoUsar).toMatch(/^Use /);
    expect(desenho.passos.every((passo) => passo.texto.length > 0)).toBe(true);
  });
});

it("leva as três táticas principais até a finalização, cada uma com duas variantes", () => {
  const principais = TATICAS_DE_EXEMPLO.filter((tatica) => tatica.tipo !== "Movimentação");
  expect(principais).toHaveLength(3);
  for (const { variantes: opcoes } of principais) {
    expect(opcoes).toHaveLength(2);
    for (const { desenho } of opcoes) {
      expect(Array.isArray(desenho.passos.at(-1)!.bola)).toBe(true);
    }
  }
});

it("não repete identificador, que vira endereço da página", () => {
  const ids = TATICAS_DE_EXEMPLO.map((tatica) => tatica.id);
  expect(new Set(ids).size).toBe(ids.length);
});

function encostos(desenho: Desenho): string[] {
  const achados: string[] = [];
  for (let passos = 0; passos <= desenho.passos.length; passos++) {
    const pecas = Object.entries(quadroApos(desenho, passos).pecas) as [Peca, Ponto][];
    for (const [nossa, ponto] of pecas.filter(([peca]) => !ehAdversario(peca))) {
      for (const [outra, dela] of pecas) {
        const metros = distancia(ponto, dela);
        if (outra !== nossa && metros < ESPACO_MINIMO_EM_METROS) {
          achados.push(`passo ${passos}: ${nossa} a ${metros.toFixed(2)} m de ${outra}`);
        }
      }
    }
  }
  return achados;
}
