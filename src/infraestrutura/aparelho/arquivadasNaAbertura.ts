import { PREFIXO_DE_ARQUIVADA } from "./marcas";

const ID = "arquivadas-na-abertura";

/**
 * A página exportada já vem com os cartões de exemplo, e aparece antes de o app ler o aparelho: a
 * arquivada piscaria na lista. Isto roda no `<head>`, antes do primeiro desenho, e esconde só as que
 * estão arquivadas. Quem não tem nenhuma não espera nada.
 */
export const ESCONDER_ARQUIVADAS = `(function () {
  try {
    var prefixo = ${JSON.stringify(PREFIXO_DE_ARQUIVADA)};
    var cartoes = Object.keys(localStorage)
      .filter(function (chave) { return chave.indexOf(prefixo) === 0; })
      .map(function (chave) {
        return "a[href$=" + JSON.stringify("/tatica/" + chave.slice(prefixo.length)) + "]";
      });
    if (cartoes.length === 0) return;
    var estilo = document.createElement("style");
    estilo.id = ${JSON.stringify(ID)};
    estilo.textContent = cartoes.join(",") + "{display:none!important}";
    document.head.appendChild(estilo);
  } catch (_) {}
})();`;

/** Depois de ler o aparelho, a lista sabe sozinha o que mostrar. */
export function mostrarOsCartoes() {
  if (typeof document !== "undefined") document.getElementById(ID)?.remove();
}
