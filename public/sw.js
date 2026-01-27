self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", function (event) {
  if (!event.data) return;
  const data = event.data.json();
  const options = {
    body: data.body,
    icon: "/ball.png",
    badge: "/ball.png",
  };
  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener("fetch", function (event) {
  // Pass-through fetch (required to be a valid PWA)
  event.respondWith(fetch(event.request));
});
