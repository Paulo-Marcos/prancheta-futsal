// Gravar e ler táticas e treinos como o app faz pela API: o pedido chega num JSON só, e a
// resposta sai em outro.
import { criarTatica, criarTreino, colocarAtividade, colocarTaticas } from "./dominio.mjs";

let proximo = 0;

/** No formato de `sortearId`, sem repetir. */
export const novoId = () => `mbq1x2y3-${(++proximo).toString(36).padStart(6, "0")}`;

export const novaTatica = (mudancas) => ({
  ...criarTatica({ id: novoId(), nome: "Quebra", tipo: "Rotação", formacao: "3-1" }),
  ...mudancas,
});

/** Com uma tática e uma atividade no roteiro. */
export function novoTreino(tatica = novaTatica(), mudancas) {
  const escolha = { tatica, variante: tatica.variantes[0] };
  const roteiro = colocarAtividade(colocarTaticas([], [escolha]), { nome: "Rachão", minutos: 20 });
  return {
    ...criarTreino({ id: novoId(), dia: "2027-01-10" }),
    foco: "Saída de pressão",
    local: "Ginásio",
    roteiro,
    ...mudancas,
  };
}

/** A API abre o corpo do pedido com json_to_record, e é ele quem dita o que chega à função. */
const GRAVAR = {
  tatica: `select prancheta.gravar_tatica(p.p_equipe, p.p_tatica, p.p_revisao) as revisao
    from json_to_record($1) as p (p_equipe uuid, p_tatica json, p_revisao uuid)`,
  treino: `select prancheta.gravar_treino(p.p_equipe, p.p_treino, p.p_revisao) as revisao
    from json_to_record($1) as p (p_equipe uuid, p_treino json, p_revisao uuid)`,
};

const pedidoDe = (tipo, equipe, documento, revisao) => [
  GRAVAR[tipo],
  [JSON.stringify({ p_equipe: equipe.id, [`p_${tipo}`]: documento, p_revisao: revisao })],
];

export const pedidoDeTatica = (...resto) => pedidoDe("tatica", ...resto);
export const pedidoDeTreino = (...resto) => pedidoDe("treino", ...resto);

const gravar =
  (montar) =>
  async (pessoa, ...resto) =>
    (await pessoa.pedir(...montar(...resto))).linhas[0].revisao;

/** Devolvem a revisão. */
export const gravarTatica = gravar(pedidoDeTatica);
export const gravarTreino = gravar(pedidoDeTreino);

async function ler(pessoa, funcao, equipe) {
  const sql = `select coalesce(json_agg(l), '[]')::text as corpo from prancheta.${funcao}($1) l`;
  return JSON.parse((await pessoa.pedir(sql, [equipe.id])).linhas[0].corpo);
}
export const lerTaticas = (pessoa, equipe) => ler(pessoa, "ler_taticas", equipe);
export const lerTreinos = (pessoa, equipe) => ler(pessoa, "ler_treinos", equipe);

/** Quem cria é o editor da equipe, pela permissão dele. Devolve o id. */
export async function porTatica(equipe, tatica = novaTatica()) {
  await gravarTatica(equipe.editor, equipe, tatica);
  return tatica.id;
}

/** Uma tática e um treino que a usa. */
export async function porTreino(equipe, mudancas) {
  const tatica = novaTatica();
  const treino = novoTreino(tatica, mudancas);
  await porTatica(equipe, tatica);
  await gravarTreino(equipe.editor, equipe, treino);
  return { tatica, treino };
}
