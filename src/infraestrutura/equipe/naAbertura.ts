import { CHAVE_DA_ESCOLHIDA, CHAVE_DO_CELULAR, SIM } from "./lembrado";
import { CHAVE_DAS_EQUIPES } from "./minhas";
import { ID } from "./mostrarOLugar";

/**
 * A página exportada mostra os cartões de exemplo e o "+" antes de o app ler o aparelho. Para quem está
 * numa equipe, os exemplos não são de lá, e o atleta não cria. Isto roda no `<head>`, como o das
 * arquivadas, e só vai na exportação que tem equipe. `base` é a pasta em que o site mora.
 */
export const esconderOQueNaoEDaEquipe = (base: string) => `(function () {
  try {
    var rota = location.pathname.slice(${base.length}).replace(/\\/$/, "");
    if (rota !== "" && rota !== "/treinos") return;
    var ler = function (chave) { return localStorage.getItem(chave); };
    var equipes = JSON.parse(ler(${JSON.stringify(CHAVE_DAS_EQUIPES)})).equipes;
    if (equipes.length === 0) return;
    if (ler(${JSON.stringify(CHAVE_DO_CELULAR)}) === ${JSON.stringify(SIM)}) return;
    var escolhida = ler(${JSON.stringify(CHAVE_DA_ESCOLHIDA)});
    var ativa = equipes.filter(function (esta) { return esta.id === escolhida; })[0] || equipes[0];
    var fora = rota === "" ? ['a[href*="/tatica/"]'] : [];
    if (ativa.meuPapel === "atleta") {
      fora.push('[aria-label="Criar tática"]', '[aria-label="Marcar treino"]');
    }
    if (fora.length === 0) return;
    var estilo = document.createElement("style");
    estilo.id = ${JSON.stringify(ID)};
    estilo.textContent = fora.join(",") + "{display:none!important}";
    document.head.appendChild(estilo);
  } catch (_) {}
})();`;
