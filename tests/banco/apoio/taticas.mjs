export const DESENHO = {
  versao: 1,
  inicio: { pecas: { F: [10, 18], P: [10, 6] }, bola: "F" },
  passos: [{ texto: "Fixo toca no pivô", movimentos: { F: { ate: [12, 12] } }, bola: "P" }],
};

/** Quem cria é o editor da equipe, pela permissão dele. */
export async function criarTatica(equipe) {
  const { linhas } = await equipe.editor.pedir(
    `insert into prancheta.tatica (equipe_id, nome, tipo, sistema)
     values ($1, 'Quebra', 'Ataque', '3-1') returning id`,
    [equipe.id],
  );
  return linhas[0].id;
}
