import { useEffect, useState } from "react";
import { buscarPacote } from "@/compartilhado/lugar/pacote";
import { enumerar, type Equipe } from "@/dominio/equipe/equipe";
import type { Pendente } from "@/infraestrutura/equipe/resgate";

/**
 * O que a pessoa mudou e o servidor ainda não tem: sair perde isso. Conta também o de uma equipe em que
 * ela não está mais e que não coube no celular. Só se apaga o que o aviso disse.
 */
export function usePendentes(pessoaId: string, equipes: readonly Equipe[]) {
  const [pendentes, setPendentes] = useState<readonly Pendente[]>([]);
  useEffect(() => {
    let vale = true;
    void buscarPacote()
      .then(({ listarPendentes }) => listarPendentes(pessoaId))
      // Sem saber, não se avisa nem se apaga: o que houver passa para o celular depois.
      .catch(() => [])
      .then((lidos) => vale && setPendentes(lidos));
    return () => void (vale = false);
  }, [pessoaId]);

  /** Os de uma equipe, ou todos. */
  return (equipe?: Equipe) => {
    const alvos = pendentes.filter(({ equipeId }) => !equipe || equipeId === equipe.id);
    const daqui = ({ equipeId }: Pendente) => equipes.some(({ id }) => id === equipeId);
    const porEnviar = alvos.filter(daqui);
    const semLugar = alvos.filter((alvo) => !daqui(alvo));
    const avisos = [
      ...(porEnviar.length > 0
        ? [
            `Você mudou ${juntar(porEnviar)}, e a equipe ainda não viu. Se sair agora, essa mudança se perde. Para não perder, volte e envie em Táticas ou Treinos.`,
          ]
        : []),
      ...(semLugar.length > 0
        ? [
            `O que você fez numa equipe em que não está mais ainda não coube neste celular: ${juntar(semLugar)}. Se sair agora, isso se perde. Para não perder, volte, libere espaço e abra Táticas.`,
          ]
        : []),
    ];
    return { alvos, avisos };
  };
}

const juntar = (alvos: readonly Pendente[]) => enumerar(alvos.map(({ nome }) => nome));
