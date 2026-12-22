import type { Problema } from "@/dominio/link/link";

const DE_NOVO = "Peça para enviarem de novo, tocando em Enviar.";

/** O que aconteceu com o link e o que a pessoa pode fazer. */
export const EXPLICACAO: Record<Problema, { titulo: string; texto: string }> = {
  incompleto: {
    titulo: "O link veio incompleto",
    texto: `Alguns aplicativos cortam links longos. ${DE_NOVO}`,
  },
  alterado: {
    titulo: "O link chegou diferente",
    texto: `Alguma letra dele mudou no caminho. ${DE_NOVO}`,
  },
  futuro: {
    titulo: "Seu app é mais antigo que o link",
    texto:
      "A tática foi enviada de uma versão mais nova do app. Atualize o seu e abra o link outra vez.",
  },
};
