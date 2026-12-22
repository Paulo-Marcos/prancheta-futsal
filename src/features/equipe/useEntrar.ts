import { useRef, useState } from "react";
import type { Falha } from "@/dominio/equipe/falhas";
import { entrarComGoogle, type RotaDeVolta } from "@/infraestrutura/equipe/conta";

/** Leva ao Google e traz de volta à mesma tela. */
export function useEntrar(volta: RotaDeVolta, falhaDaVolta: Falha | null) {
  const ocupado = useRef(false);
  const [abrindo, setAbrindo] = useState(false);
  const [falha, setFalha] = useState(falhaDaVolta);

  async function entrar() {
    if (ocupado.current) return;
    ocupado.current = true;
    setAbrindo(true);
    setFalha(await entrarComGoogle(volta));
    // Quem volta pela seta do navegador encontra a tela como estava: o botão tem de servir de novo.
    ocupado.current = false;
    setAbrindo(false);
  }

  return { abrindo, falha, entrar: () => void entrar() };
}
