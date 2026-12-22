// As funções que o app usa para criar o que grava. O empacotador do app completa o ".ts" dos
// caminhos do domínio; aqui, quem completa é isto.
import { registerHooks } from "node:module";

registerHooks({
  resolve(caminho, contexto, seguir) {
    const semFinal = caminho.startsWith(".") && !/\.\w+$/.test(caminho);
    return seguir(semFinal ? `${caminho}.ts` : caminho, contexto);
  },
});

const doDominio = (arquivo) => import(new URL(`../../../src/dominio/${arquivo}`, import.meta.url));

export const { criarTatica, copiarTatica, criarVariante, arrematar, trocarDesenho } =
  await doDominio("tatica/criar.ts");
export const { lerTatica } = await doDominio("tatica/lerTatica.ts");
export const { limparTatica } = await doDominio("tatica/limparTatica.ts");
export const { TAMANHO_DO_TIPO } = await doDominio("tatica/tipos.ts");
export const { FORMACOES_DA_PARTE } = await doDominio("jogada/formacoes.ts");
export const { problemasDoDesenho, MAXIMO_DE_PASSOS } = await doDominio("jogada/validarDesenho.ts");
export const { abrirPasso, curvar, moverPeca, passarBola } = await doDominio("jogada/edicao.ts");
export const { PECAS } = await doDominio("jogada/jogada.ts");
export const { PARTES } = await doDominio("quadra/medidas.ts");
export const { LIMITES } = await doDominio("link/formato.ts");
export const { adotarRecebida } = await doDominio("link/recebida.ts");
export const { COMPLETA, sortearTatica } = await doDominio("link/taticaDeTeste.ts");
export const { criarTreino, copiarTreino, cancelarTreino, reativarTreino, arrematarTreino } =
  await doDominio("treino/treino.ts");
export const { lerTreino } = await doDominio("treino/lerTreino.ts");
export const { colocarTaticas, colocarAtividade, moverItem, tirarItem, trocarMinutos, MINUTOS } =
  await doDominio("treino/roteiro.ts");
export const { acharUso } = await doDominio("treino/uso.ts");
