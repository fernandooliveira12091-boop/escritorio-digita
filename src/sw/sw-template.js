/* Escritório Digital — Service Worker.
 *
 * Sigilo: este arquivo guarda no aparelho SOMENTE os arquivos fixos do sistema (código, estilos,
 * ícones e logotipo), listados no build em PRECACHE. Nunca passa pelo cache:
 *  - nada de outro endereço (banco de dados, login, funções, tribunais, WhatsApp, fontes);
 *  - os modelos de documento (modelos-docx) e qualquer arquivo baixado ou enviado;
 *  - qualquer pedido que não seja GET.
 * Dados de clientes, processos, documentos e tokens de login nunca entram no cache do Service Worker.
 */
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;
const CACHE = `escritorio-estatico-${VERSION}`;
const SCOPE = new URL(self.registration.scope);
const PRECACHE_URLS = new Set(PRECACHE.map((p) => new URL(p, SCOPE).href));
const SHELL = new URL("index.html", SCOPE).href;

self.addEventListener("install", (event) => {
  // Baixa a versão nova inteira antes de ficar pronta. Não assume o controle sozinha:
  // espera a pessoa tocar em "Atualizar" (ou fechar todas as janelas do sistema).
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([...PRECACHE_URLS])));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("escritorio-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
  if (event.data === "VERSION") event.source?.postMessage({ type: "VERSION", version: VERSION });
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== SCOPE.origin || !url.href.startsWith(SCOPE.href)) return; // banco, login, APIs: direto na rede
  if (url.pathname.includes("/modelos-docx/") || url.search) return; // documentos e pedidos com parâmetros: direto na rede

  // Abrir o sistema: sempre a versão mais nova da internet; sem internet, a casca guardada.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(async () => (await caches.match(SHELL)) ?? Response.error()));
    return;
  }
  // Arquivos fixos da versão (nome com impressão digital): do aparelho, sem esperar a rede.
  const clean = url.origin + url.pathname;
  if (PRECACHE_URLS.has(clean) || url.pathname.includes("/assets/")) {
    event.respondWith((async () => {
      const hit = await caches.match(clean);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && url.pathname.includes("/assets/")) (await caches.open(CACHE)).put(clean, res.clone());
      return res;
    })());
  }
});

// ---------- Notificações push ----------
// O aviso traz só um resumo sem nomes de clientes nem números de processo (aparece na tela bloqueada).
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data?.text() }; }
  const title = d.title || "Escritório Digital";
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || "",
    tag: d.tag || undefined,
    renotify: !!d.tag,
    icon: new URL("pwa/icon-192.png", SCOPE).href,
    badge: new URL("pwa/maskable-192.png", SCOPE).href,
    data: { url: d.url || "#/home" },
    lang: "pt-BR",
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "#/home", SCOPE).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const win = wins.find((w) => w.url.startsWith(SCOPE.href));
    // Sistema já aberto: só traz para a frente e troca de tela (sem recarregar).
    if (win) { win.postMessage({ type: "NAVIGATE", url: target }); return win.focus(); }
    return self.clients.openWindow(target);
  })());
});
