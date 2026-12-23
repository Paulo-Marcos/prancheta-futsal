// Uma tática e um treino que o app e o banco aceitam.
const DESENHO = {
  versao: 1,
  inicio: { pecas: { F: [10, 17], P: [10, 5] }, bola: "F" },
  passos: [{ texto: "F passa.", movimentos: { P: { ate: [4, 4] } }, bola: "P" }],
};
export const montarTatica = (id, mudanca = {}) => ({
  id,
  nome: `Tática ${id}`,
  tipo: "ofensiva",
  capa: { passo: 0, canto: [0, 0] },
  variantes: [{ id: "variante-1", nome: "Principal", quandoUsar: "", desenho: DESENHO }],
  ...mudanca,
});
export const montarTreino = (id, citadas = [], mudanca = {}) => ({
  versao: 1,
  id,
  foco: "Saída de bola",
  dia: "2030-05-10",
  comeca: "20:00",
  termina: "21:30",
  local: "Ginásio",
  roteiro: citadas.map((tatica, i) => ({
    id: `item-${i}`,
    tipo: "tatica",
    minutos: 10,
    tatica: { id: tatica.id, nome: tatica.nome },
    variante: { id: "variante-1", nome: "Principal" },
  })),
  ...mudanca,
});
