import { createElement, type ComponentType } from "react";
import { pacote, type Telas } from "./pacote";

/**
 * As telas da equipe, para quem as mostra sem trazer o código delas. Só se desenham com um `Lugar` ou uma
 * `Saida`, e aí ele já chegou.
 */
export const BotaoDeQuemEstudou = usar("BotaoDeQuemEstudou");
export const CartaoDeLugar = usar("CartaoDeLugar");
export const FolhaDeQuemEstudou = usar("FolhaDeQuemEstudou");
export const NaoFoiParaAEquipe = usar("NaoFoiParaAEquipe");
export const RetomarRascunho = usar("RetomarRascunho");
export const SaiuDaEquipe = usar("SaiuDaEquipe");
export const SemCopia = usar("SemCopia");

function usar<Nome extends keyof Telas>(nome: Nome): Telas[Nome] {
  const Peca = (props: object) => createElement(pacote()[nome] as ComponentType<object>, props);
  return Peca as Telas[Nome];
}
