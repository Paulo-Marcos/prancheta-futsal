import { acharUso } from "@/dominio/treino/uso";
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
import {
  taticasSoNoAparelho,
  treinosSoNoAparelho,
  type Taticas,
  type Treinos,
} from "./soNoAparelho";

/** Onde se grava, conforme o lugar. */
export function taticasDoLugar(equipeId: string | null): Taticas {
  if (equipeId === null) return taticasSoNoAparelho;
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
  if (equipeId === null) return treinosSoNoAparelho;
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
