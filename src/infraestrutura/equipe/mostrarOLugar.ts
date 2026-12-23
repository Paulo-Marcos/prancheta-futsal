/** O estilo que `naAbertura.ts` põe na página exportada. O texto dele não vai no código do app. */
export const ID = "na-equipe-ao-abrir";

/** Depois de ler o aparelho, a tela sabe sozinha o que é de onde a pessoa está. */
export function mostrarOLugar() {
  if (typeof document !== "undefined") document.getElementById(ID)?.remove();
}
