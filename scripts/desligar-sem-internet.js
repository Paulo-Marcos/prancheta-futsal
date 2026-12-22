// Saída de emergência: a exportação a publica no lugar de public/sw.js quando
// src/infraestrutura/aparelho/semInternet.json está desligado. Ver docs/adr/0005-abrir-sem-internet.md.
const SITE = self.registration.scope;
/** Os caches são de todo o domínio, dividido com outros sites. */
const NOME = "prancheta:";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (evento) => evento.waitUntil(sairSeSozinha()));

self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.method !== "GET" || !request.url.startsWith(SITE)) return;
  // Página nova vem do site, sem passar por aqui.
  if (request.mode === "navigate") evento.waitUntil(sairSeSozinha());
  else evento.respondWith(abrirArquivo(request));
});

/** Uma página antiga aberta, talvez com uma edição em curso, ainda precisa do que foi guardado. */
async function sairSeSozinha() {
  const janelas = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  if (janelas.some(({ url }) => url.startsWith(SITE))) return;
  await Promise.all((await listarGuardados()).map((nome) => caches.delete(nome)));
  await self.registration.unregister();
}

/** O guardado pode ser justamente o defeito: só vale para o que o site já não tem. */
async function abrirArquivo(request) {
  const doSite = await fetch(request).catch(() => null);
  if (doSite?.ok) return doSite;
  for (const nome of await listarGuardados()) {
    const guardado = await (await caches.open(nome)).match(request.url);
    if (guardado) return guardado;
  }
  return doSite ?? Response.error();
}

async function listarGuardados() {
  return (await caches.keys()).filter((nome) => nome.startsWith(NOME));
}
