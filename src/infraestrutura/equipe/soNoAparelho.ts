import type { Marcas } from "@/dominio/tatica/lista";
import type { Tatica } from "@/dominio/tatica/tatica";
import { manterCancelamento, type Treino } from "@/dominio/treino/treino";
import type { Uso } from "@/dominio/treino/uso";
import { marcasNoAparelho, type Marca } from "../aparelho/marcas";
import { taticasNoAparelho, type Guardadas, type RepositorioDeTaticas } from "../aparelho/taticas";
import {
  conferirUso,
  mudarTreino,
  treinosNoAparelho,
  type RepositorioDeTreinos,
} from "../aparelho/treinos";

/**
 * O que se faz com as táticas e os treinos de um lugar, e como é em "Só neste celular". É o que todo
 * mundo carrega; o da equipe, em `doLugar.ts`, só quem tem uma. Na equipe, tudo o que pede o servidor
 * falha com `NaoSubiu` quando ele não confirma; no aparelho, como sempre.
 */
type Guardar<T> = (registro: T, revisao: string | null) => Promise<Guardou>;
/**
 * Recebe a revisão de onde a edição partiu e devolve a de onde a próxima parte, ou diz que o aparelho
 * recusou. No aparelho não há revisão.
 */
export type Guardou = { revisao: string | null } | "recusou";

export type Taticas = Omit<RepositorioDeTaticas, "ler" | "guardar"> & {
  /** Como `Guardar`. */
  guardar: Guardar<Tatica>;
  /** Guarda uma que tem de onde refazer, como a que veio num link: sem rascunho. */
  criar: (tatica: Tatica) => Promise<boolean>;
  marcar: (marca: Marca, taticaId: string, ligar: boolean) => Promise<boolean>;
  conferirUso: (taticaId: string) => Promise<Uso>;
};

export type Treinos = {
  /** Como `Guardar`. */
  guardar: Guardar<Treino>;
  criar: RepositorioDeTreinos["guardar"];
  mudar: (lido: Treino, mudar: (guardado: Treino) => Treino) => Promise<boolean>;
};

const guardarSemRevisao =
  <T>(guardar: (registro: T) => Promise<boolean>): Guardar<T> =>
  async (registro) =>
    (await guardar(registro)) ? { revisao: null } : "recusou";

export const taticasSoNoAparelho: Taticas = {
  ...taticasNoAparelho,
  guardar: guardarSemRevisao((tatica) => taticasNoAparelho.guardar(tatica)),
  criar: (tatica) => taticasNoAparelho.guardar(tatica),
  marcar: marcasNoAparelho.marcar,
  conferirUso,
};

export const treinosSoNoAparelho: Treinos = {
  // Editar não cancela nem reativa: isso fica como está, que outra aba pode ter mudado.
  guardar: guardarSemRevisao((editado) =>
    mudarTreino(editado, (guardado) => manterCancelamento(editado, guardado)),
  ),
  criar: (treino) => treinosNoAparelho.guardar(treino),
  mudar: mudarTreino,
};

/** Falha como o aparelho quando ele não deixa ler o que é da pessoa. */
export async function lerTaticasSoNoAparelho(): Promise<Guardadas & { marcas: Marcas }> {
  const [guardadas, marcas] = await Promise.all([taticasNoAparelho.ler(), marcasNoAparelho.ler()]);
  return { ...guardadas, marcas };
}
