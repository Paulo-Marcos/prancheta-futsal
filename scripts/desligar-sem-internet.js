// Saída de emergência: publicado no lugar de public/sw.js, tira o app do cache de quem já o tem.
// Quando e como usar: docs/adr/0005-abrir-sem-internet.md.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (evento) => evento.waitUntil(sair()));

/** Sem mexer nas páginas abertas: pode haver uma edição em curso. */
async function sair() {
  // Os caches são de todo o domínio, dividido com outros sites.
  const daqui = (await caches.keys()).filter((nome) => nome.startsWith("prancheta:"));
  await Promise.all(daqui.map((nome) => caches.delete(nome)));
  await self.registration.unregister();
}
