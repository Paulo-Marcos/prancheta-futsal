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
import type { DeQuem } from "./rascunhos";
import type { Taticas, Treinos } from "./soNoAparelho";

/** Onde se grava numa equipe, e em nome de quem abriu a tela. */
export function taticasDoLugar(deQuem: DeQuem): Taticas {
  const { equipeId } = deQuem;
  return {
    guardar: async (registro, revisao) => ({
      revisao: await gravarNaEquipe(deQuem, { tipo: "tatica", registro, revisao, pronto: true }),
    }),
    criar: async (tatica) => {
      await criarNaEquipe(deQuem, tatica);
      return true;
    },
    // Na equipe, um tipo existe quando uma tática o usa: não há o que guardar à parte.
    guardarTipo: () => Promise.resolve(true),
    apagar: (id) => apagarDaEquipe(deQuem, id),
    async marcar(marca, id, ligar) {
      if (marca === "arquivo") {
        await arquivarNaEquipe(deQuem, id, ligar);
        return true;
      }
      const guardou = await deixarEstudoPendente(deQuem, id, ligar);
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

export function treinosDoLugar(deQuem: DeQuem): Treinos {
  return {
    guardar: async (registro, revisao) => ({
      revisao: await gravarNaEquipe(deQuem, { tipo: "treino", registro, revisao, pronto: true }),
    }),
    criar: async (treino) => {
      await criarNaEquipe(deQuem, treino);
      return true;
    },
    mudar: async ({ id }, mudar) => {
      await mudarTreinoNaEquipe(deQuem, id, mudar);
      return true;
    },
  };
}
