import type { Equipe } from "@/dominio/equipe/equipe";

/**
 * Para a lista que abre de novo não mostrar, enquanto lê, o que é do outro lugar ou de outro papel. Nula é
 * "Só neste celular"; sem valor, ainda não se leu desde que a pessoa entrou aqui ou trocou de lugar.
 */
let ultima: Equipe | null | undefined;
export const lerUltimaEquipe = () => ultima;
export const lembrarUltima = (equipe: Equipe | null) => void (ultima = equipe);
export const esquecerUltima = () => void (ultima = undefined);
