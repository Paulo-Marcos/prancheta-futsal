import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";
import type { Procurado, TaticasDoLugar, TreinosDoLugar } from "@/infraestrutura/equipe/lerDoLugar";
import { lerMinhas, lerSaida } from "@/infraestrutura/equipe/minhas";
import {
  lerTaticasSoNoAparelho,
  taticasSoNoAparelho,
  treinosSoNoAparelho,
} from "@/infraestrutura/equipe/soNoAparelho";
import { RASCUNHOS } from "@/infraestrutura/equipe/daConta";
import type { DeQuem } from "@/infraestrutura/equipe/rascunhos";
import { acharChaves } from "@/infraestrutura/aparelho/registros";
import { treinosNoAparelho } from "@/infraestrutura/aparelho/treinos";
import { buscarPacote, pacote, pacoteAberto } from "./pacote";

/**
 * O que decide, na abertura, se há equipe neste aparelho. Sem ela o app é o de antes. Com ela, o resto
 * vem do pacote; se ele não chega, a leitura falha com `FaltouParte`: dizer que a pessoa está só no
 * celular esconderia o que ela fez na equipe.
 */
async function temEquipe(): Promise<boolean> {
  if (!EQUIPE_LIGADA) return false;
  const [minhas, saida, rascunhos] = await Promise.all([
    lerMinhas(),
    lerSaida(),
    acharChaves(RASCUNHOS),
  ]);
  // O que alguém fez e nenhuma equipe viu nunca fica escondido, nem sem ninguém dentro.
  return saida !== null || rascunhos.length > 0 || (minhas !== null && minhas.equipes.length > 0);
}

const SEM_LUGAR = { lugar: null, saida: null };

/** Para o código já estar a caminho enquanto a fonte ainda carrega. Quem precisar dele diz a falha. */
export async function adiantarPacote(): Promise<void> {
  if (await temEquipe()) await buscarPacote().catch(() => undefined);
}

export async function lerTaticasDoLugar(procurado?: Procurado): Promise<TaticasDoLugar> {
  if (await temEquipe()) return (await buscarPacote()).lerTaticasDoLugar(procurado);
  return { ...(await lerTaticasSoNoAparelho()), ...SEM_LUGAR };
}

export async function lerTreinosDoLugar(procurado?: Procurado): Promise<TreinosDoLugar> {
  if (await temEquipe()) return (await buscarPacote()).lerTreinosDoLugar(procurado);
  return { ...(await treinosNoAparelho.ler()), ...SEM_LUGAR };
}

/** Sem o pacote, a leitura de antes já disse que não há equipe, ou por que ela não abriu. */
export const atualizarOLugar = async (): Promise<boolean> =>
  (await pacoteAberto()?.atualizarOLugar()) ?? false;

/** Nulo é "Só neste celular". Na equipe, grava-se em nome de quem a tela abriu. */
export const taticasDoLugar = (deQuem: DeQuem | null) =>
  deQuem ? pacote().taticasDoLugar(deQuem) : taticasSoNoAparelho;

export const treinosDoLugar = (deQuem: DeQuem | null) =>
  deQuem ? pacote().treinosDoLugar(deQuem) : treinosSoNoAparelho;
