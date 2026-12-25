import type { ParteDoTutorial } from "@/infraestrutura/aparelho/tutorial";

export const PARTES: Record<ParteDoTutorial, { numero: number; nome: string }> = {
  assistir: { numero: 1, nome: "Assistir" },
  treinar: { numero: 2, nome: "Treinar" },
  criar: { numero: 3, nome: "Criar um passo" },
};

export const RESUMO = "Assista, treine e crie um passo";
