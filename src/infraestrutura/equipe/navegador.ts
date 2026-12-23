/**
 * O que o login pede ao navegador, num lugar só. O app das lojas ganha o seu ao lado, em
 * `navegador.native.ts`, com a janela de login do sistema.
 */

/** Troca o app pela página de login. */
export const irPara = (endereco: string): void => window.location.assign(endereco);

/** Sem sinal, sair do app para o Google mostraria a página de erro do navegador. */
export const estaSemSinal = (): boolean => navigator.onLine === false;
