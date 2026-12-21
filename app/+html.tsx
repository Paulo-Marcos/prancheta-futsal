import { ScrollViewStyleReset, useServerDocumentContext } from "expo-router/html";
import type { PropsWithChildren } from "react";
import { cores } from "@/compartilhado/tema/tema";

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
        <meta name="description" content="As jogadas da sua equipe de futsal, passo a passo." />
        <meta name="theme-color" content={cores.marinho} />
        <meta name="apple-mobile-web-app-title" content="Prancheta" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="apple-touch-icon" href="/icones/apple-touch-icon.png" />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: ESTILO }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

/** O anel de foco do desenho: o navegador só o mostra para quem usa teclado. */
const ESTILO = `
body { background: ${cores.fundo}; }
button:focus-visible, a:focus-visible, input:focus-visible, [tabindex]:focus-visible {
  outline: 3px solid ${cores.voce}; outline-offset: 2px;
}`;
