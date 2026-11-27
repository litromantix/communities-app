/* Cache only static fallback assets, never app HTML, RSC, API responses or
   mutations. Bump this version when icons or the offline page change. */
const CACHE_PREFIX = "bilkent-comms-pwa-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const OFFLINE_URL = "/offline.html";
const PUBLIC_ASSETS = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png", "/icons/apple-touch-icon.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(
    PUBLIC_ASSETS.map(url => new Request(url, { cache: "reload", credentials: "omit" })),
  )));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("message", event => {
  if (event.data?.type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
  if (event.data?.type === "PUSH_CAPABILITIES") event.ports[0]?.postMessage({push:true});
});

self.addEventListener("push", event => {
  let id;
  try { id=event.data?.json()?.notificationId; } catch { /* Use a generic alert. */ }
  event.waitUntil(self.registration.showNotification("Bilkent Comms",{
    body:"You have a new notification. Open your inbox to view it.",
    icon:"/icons/icon-192.png",badge:"/icons/icon-192.png",
    tag:typeof id==="string"&&/^[0-9a-f-]{36}$/i.test(id)?`notification-${id}`:"bilkent-comms-update",
    data:{url:"/notifications"},
  }));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const url=new URL("/notifications",self.location.origin).href;
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const existing=windows.find(client=>client.url===url);
    if(existing){await existing.focus();return;}
    await self.clients.openWindow(url);
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/auth/") || ["/login", "/signup", "/forgot-password", "/reset-password", "/resend-verification"].includes(url.pathname)) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return await cache.match(OFFLINE_URL) || Response.error();
    }));
  } else if (PUBLIC_ASSETS.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(CACHE_NAME).then(async cache => await cache.match(url.pathname) || fetch(request)));
  }
});
