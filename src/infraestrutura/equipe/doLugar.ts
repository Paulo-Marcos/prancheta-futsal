import type { Tatica } from "@/dominio/tatica/tatica";
import { manterCancelamento, type Treino } from "@/dominio/treino/treino";
import { acharUso, type Uso } from "@/dominio/treino/uso";
import { marcasNoAparelho, type Marca } from "../aparelho/marcas";
import { taticasNoAparelho, type RepositorioDeTaticas } from "../aparelho/taticas";
import {
  conferirUso,
  mudarTreino,
  treinosNoAparelho,
  type RepositorioDeTreinos,
} from "../aparelho/treinos";
import { contarGravacao } from "./atualizar";
import { lerCopia, separarTreinos } from "./copia";
import { deixarEstudoPendente } from "./estudos";
import {
  apagarDaEquipe,
  arquivarNaEquipe,
  criarNaEquipe,
  gravarNaEquipe,
  mudarTreinoNaEquipe,
} from "./gravar";

/**
 * Onde se grava, conforme o lugar. Na equipe, tudo o que pede o servidor falha com `NaoSubiu` quando
 * ele não confirma; no aparelho, como sempre.
 */
type Guardar<T> = (registro: T, revisao: string | null) => Promise<Guardou>;
/**
 * Recebe a revisão de onde a edição partiu e devolve a de onde a próxima parte, ou diz que o aparelho
 * recusou. No aparelho não há revisão.
 */
export type Guardou = { revisao: string | null } | "recusou";

type Taticas = Omit<RepositorioDeTaticas, "ler" | "guardar"> & {
  /** Como `Guardar`. */
  guardar: Guardar<Tatica>;
  /** Guarda uma que tem de onde refazer, como a que veio num link: sem rascunho. */
  criar: (tatica: Tatica) => Promise<boolean>;
  marcar: (marca: Marca, taticaId: string, ligar: boolean) => Promise<boolean>;
  conferirUso: (taticaId: string) => Promise<Uso>;
};

type Treinos = {
  /** Como `Guardar`. */
  guardar: Guardar<Treino>;
  criar: RepositorioDeTreinos["guardar"];
  mudar: (lido: Treino, mudar: (guardado: Treino) => Treino) => Promise<boolean>;
};

export function taticasDoLugar(equipeId: string | null): Taticas {
  if (equipeId === null) {
    return {
      ...taticasNoAparelho,
      guardar: noAparelho(taticasNoAparelho.guardar),
      criar: taticasNoAparelho.guardar,
      marcar: marcasNoAparelho.marcar,
      conferirUso,
    };
  }
  return {
    guardar: async (registro, revisao) => ({
      revisao: await gravarNaEquipe(equipeId, { tipo: "tatica", registro, revisao, pronto: true }),
    }),
    criar: async (tatica) => {
      await criarNaEquipe(equipeId, tatica);
      return true;
    },
    // Na equipe, um tipo existe quando uma tática o usa: não há o que guardar à parte.
    guardarTipo: () => Promise.resolve(true),
    apagar: (id) => apagarDaEquipe(equipeId, id),
    async marcar(marca, id, ligar) {
      if (marca === "arquivo") {
        await arquivarNaEquipe(equipeId, id, ligar);
        return true;
      }
      const guardou = await deixarEstudoPendente(equipeId, id, ligar);
      // A próxima leitura não espera: é ela que o leva.
      contarGravacao();
      return guardou;
    },
    async conferirUso(id) {
      const { bons, danificados, futuros } = separarTreinos(
        (await lerCopia(equipeId))?.treinos ?? [],
      );
      return acharUso(id, { lidos: bons, semAbrir: danificados.length + futuros.length });
    },
  };
}

export function treinosDoLugar(equipeId: string | null): Treinos {
  if (equipeId === null) {
    return {
      // Editar não cancela nem reativa: isso fica como está, que outra aba pode ter mudado.
      guardar: noAparelho((editado) =>
        mudarTreino(editado, (guardado) => manterCancelamento(editado, guardado)),
      ),
      criar: treinosNoAparelho.guardar,
      mudar: mudarTreino,
    };
  }
  return {
    guardar: async (registro, revisao) => ({
      revisao: await gravarNaEquipe(equipeId, { tipo: "treino", registro, revisao, pronto: true }),
    }),
    criar: async (treino) => {
      await criarNaEquipe(equipeId, treino);
      return true;
    },
    mudar: async ({ id }, mudar) => {
      await mudarTreinoNaEquipe(equipeId, id, mudar);
      return true;
    },
  };
}

const noAparelho =
  <T>(guardar: (registro: T) => Promise<boolean>): Guardar<T> =>
  async (registro) =>
    (await guardar(registro)) ? { revisao: null } : "recusou";
