/**
 * Quanto cabe em cada campo de uma tática. Os mesmos números valem no link e no
 * banco, que ainda não guarda vídeo.
 */
export const LIMITES = {
  id: 40,
  nome: 80,
  tipo: 40,
  sistema: 20,
  orientacao: 600,
  variantes: 20,
  nomeDaVariante: 60,
  quandoUsar: 200,
  textoDoPasso: 200,
  videos: 5,
  nomeDoVideo: 60,
  linkDoVideo: 300,
} as const;

/** O que a pessoa digita no nome. O resto até o limite é do " (cópia)" que o app acrescenta. */
export const NOME_ESCRITO = 60;
