import { faltaEspaco } from "@/infraestrutura/aparelho/memoria";

/** Nulo se guardou. Se não, o que dizer à pessoa: só pede para liberar espaço quando é o que falta. */
export async function tentarGuardar(guardar: () => Promise<boolean>): Promise<string | null> {
  try {
    return (await guardar()) ? null : "O aparelho não guardou. Tente de novo.";
  } catch (erro) {
    if (!faltaEspaco(erro)) return "O aparelho não guardou. Tente de novo.";
    return "O aparelho não guardou. Libere espaço e tente de novo.";
  }
}
