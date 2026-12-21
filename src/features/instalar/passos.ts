import type { NomeDeIcone } from "@/compartilhado/controles/Icone";

export type Aparelho = "iphone" | "android";

type Roteiro = { titulo: string; passos: { texto: string; icone?: NomeDeIcone }[] };

export const ROTEIROS: Record<Aparelho, Roteiro> = {
  iphone: {
    titulo: "Três toques no Safari",
    passos: [
      { texto: "Toque em Compartilhar", icone: "compartilhar" },
      { texto: "Escolha Adicionar à Tela de Início", icone: "mais" },
      { texto: "Toque em Adicionar. O ícone aparece com os outros apps." },
    ],
  },
  android: {
    titulo: "Três toques no Chrome",
    passos: [
      { texto: "Toque nos três pontos do navegador", icone: "pontos" },
      { texto: "Escolha Adicionar à tela inicial", icone: "mais" },
      { texto: "Toque em Instalar. O ícone aparece com os outros apps." },
    ],
  },
};
