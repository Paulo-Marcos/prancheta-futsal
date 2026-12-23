import { useEffect, useState } from "react";
import { buscarPacote } from "@/compartilhado/lugar/pacote";
import { enumerar, type Equipe } from "@/dominio/equipe/equipe";

/** Por equipe, o nome do que a pessoa mudou e o servidor ainda não tem: sair dela perde isso. */
export function usePendentes(equipes: readonly Equipe[]) {
  const [pendentes, setPendentes] = useState<ReadonlyMap<string, readonly string[]>>(new Map());
  const ids = equipes.map(({ id }) => id).join();
  useEffect(() => {
    let vale = true;
    const lendo = ids.split(",").map(async (id) => {
      const { listarPendentes } = await buscarPacote();
      return [id, await listarPendentes(id)] as const;
    });
    void Promise.all(lendo).then((lidos) => {
      if (vale) setPendentes(new Map(lidos));
    });
    return () => void (vale = false);
  }, [ids]);

  /** O aviso de quem vai deixar estas equipes, para juntar aos textos da pergunta. */
  return (deQuais: readonly Equipe[]): string[] => {
    const nomes = deQuais.flatMap(({ id }) => pendentes.get(id) ?? []);
    if (nomes.length === 0) return [];
    return [
      `Você mudou ${enumerar(nomes)}, e a equipe ainda não viu. Se sair agora, essa mudança se perde. Para não perder, volte e envie em Táticas ou Treinos.`,
    ];
  };
}
