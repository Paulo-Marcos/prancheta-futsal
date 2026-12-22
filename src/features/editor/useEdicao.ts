import { useState } from "react";
import {
  abrirPasso,
  apagarPasso,
  derivarAte,
  passoVazio,
  semPassosVazios,
} from "@/dominio/jogada/edicao";
import type { Desenho } from "@/dominio/jogada/jogada";
import { MAXIMO_DE_PASSOS } from "@/dominio/jogada/validarDesenho";
import { criarVariante, type NovaVariante } from "@/dominio/tatica/criar";
import type { Tatica } from "@/dominio/tatica/tatica";
import {
  abrirHistorico,
  desfazer,
  largarPassoVazio,
  mudar,
  mudarDesenho,
  navegar,
  varianteAberta,
} from "./historico";

/** Estado do editor. O que devolve texto é o que a pessoa precisa saber depois do gesto. */
export function useEdicao(tatica: Tatica, varianteInicial?: string) {
  const [historico, setHistorico] = useState(() => abrirHistorico(tatica, varianteInicial));
  const { agora } = historico;
  const { passo } = agora;
  const variante = varianteAberta(agora);
  const { desenho } = variante;
  const total = desenho.passos.length;

  function largar(): { livre: typeof historico; aviso: string | null } {
    const { historico: livre, largado } = largarPassoVazio(historico);
    return {
      livre,
      aviso: largado ? `O passo ${passo} estava vazio e não foi gravado.` : null,
    };
  }

  function irPara(alvo: number): string | null {
    if (alvo === passo) return null;
    const { livre, aviso } = largar();
    const caiu = aviso !== null && alvo > passo ? 1 : 0;
    setHistorico(navegar(livre, { passo: alvo - caiu }));
    return aviso;
  }

  function avancar(): string | null {
    if (passoVazio(desenho, passo)) return "Passo vazio. Mova uma peça ou passe a bola.";
    if (passo === MAXIMO_DE_PASSOS) return `São ${MAXIMO_DE_PASSOS} passos, o limite da tática.`;
    const aberto = passo < total ? agora : mudarDesenho(agora, abrirPasso);
    setHistorico(navegar(historico, { ...aberto, passo: passo + 1 }));
    return null;
  }

  return {
    ...agora,
    variante,
    desenho,
    total,
    irPara,
    avancar,
    /** Quantas ainda dá para desfazer. */
    mudancas: historico.antes.length,
    desfazer: () => setHistorico(desfazer),
    /** `grupo` junta mudanças seguidas num desfazer só. */
    mudar: (como: (desenho: Desenho) => Desenho, grupo?: string) =>
      setHistorico((atual) =>
        mudar(atual, (edicao) => mudarDesenho(edicao, como), grupo && `${grupo}:${passo}`),
      ),
    /** A próxima mudança passa a ser outra, mesmo que do mesmo tipo. */
    fecharGrupo: () => setHistorico((atual) => ({ ...atual, grupo: null })),
    apagarPasso: () =>
      setHistorico(
        mudar(historico, (edicao) => ({
          ...mudarDesenho(edicao, (atual) => apagarPasso(atual, passo)),
          passo: passo - 1,
        })),
      ),
    trocarVariante(varianteId: string): string | null {
      if (varianteId === variante.id) return null;
      const { livre, aviso } = largar();
      setHistorico(navegar(livre, { varianteId, passo: 0 }));
      return aviso;
    },
    abrir: (varianteId: string, alvo: number) =>
      setHistorico(navegar(historico, { varianteId, passo: alvo })),
    /** Até que passo a variante nova repete esta: o passo em branco não conta. */
    passosParaVariante: semPassosVazios(derivarAte(desenho, passo)).passos.length,
    criarVariante(pedido: Pick<NovaVariante, "nome" | "quandoUsar">) {
      const { livre } = largar();
      setHistorico(
        mudar(livre, ({ tatica: atual, passo: ate }) => {
          const nova = criarVariante(atual, { ...pedido, de: variante.id, passo: ate });
          const desenhoNovo = nova.tatica.variantes.at(-1)!.desenho;
          return { tatica: nova.tatica, varianteId: nova.id, passo: desenhoNovo.passos.length };
        }),
      );
    },
  };
}
