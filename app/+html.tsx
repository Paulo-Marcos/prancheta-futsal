import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import type { PropsWithChildren } from "react";
import { cores } from "@/compartilhado/tema/tema";
import { ESCONDER_ARQUIVADAS } from "@/infraestrutura/aparelho/arquivadasNaAbertura";
import { PREPARAR_O_TUTORIAL } from "@/infraestrutura/aparelho/tutorial";
import { EQUIPE_LIGADA } from "@/infraestrutura/equipe/configuracao";
import { esconderOQueNaoEDaEquipe } from "@/infraestrutura/equipe/naAbertura";

/** Pasta em que o site mora. O Expo preenche com o `baseUrl` do app.json ao exportar. */
const BASE = process.env.EXPO_BASE_URL ?? "";

/** Casca de toda página web. Roda só na exportação, sem acesso ao navegador. */
export default function Casca({ children }: PropsWithChildren) {
  // Título, fontes e scripts de cada página chegam por aqui.
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();
  return (
    <html {...htmlAttributes} lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        {/* Vale até a página abrir, e é o que aparece na prévia de um link compartilhado. */}
        <title>Prancheta</title>
        <meta name="description" content="As táticas da sua equipe de futsal, passo a passo." />
        <meta name="theme-color" content={cores.marinho} />
        <meta name="apple-mobile-web-app-title" content="Prancheta" />
        <link rel="manifest" href={`${BASE}/manifest.webmanifest`} />
        <link rel="apple-touch-icon" href={`${BASE}/icones/apple-touch-icon.png`} />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: ESTILO }} />
        <script dangerouslySetInnerHTML={{ __html: ESCONDER_ARQUIVADAS }} />
        <script dangerouslySetInnerHTML={{ __html: PREPARAR_O_TUTORIAL }} />
        {EQUIPE_LIGADA && (
          <script dangerouslySetInnerHTML={{ __html: esconderOQueNaoEDaEquipe(BASE) }} />
        )}
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

/**
 * A altura é a que está à vista: com a barra do navegador na tela, 100% pode passar dela.
 *
 * O anel de foco do desenho: escuro no claro, branco no topo, no convite e na quadra.
 * Nos dois últimos fica por dentro, porque a borda deles encosta no claro. Peça não tem borda: nela
 * o anel fica por fora.
 * O navegador só o mostra para quem usa teclado.
 */
const ESTILO = `
html, body, #root { height: 100dvh; }
body { background: ${cores.fundo}; }
html :where(button, a, input, textarea, [tabindex]):focus-visible {
  outline: 3px solid ${cores.tinta}; outline-offset: 2px;
}
html header :focus-visible, html aside :focus-visible { outline-color: ${cores.cartao}; }
html [role="slider"]:focus-visible, html #pecas-da-quadra :focus-visible {
  outline-color: ${cores.cartao};
}
html aside :focus-visible, html [role="slider"]:focus-visible { outline-offset: -3px; }`;
