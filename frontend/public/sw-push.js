/**
 * SpendWise Web Push Service Worker Extension
 * Imported into the Workbox PWA service worker via vite.config.js (`importScripts`).
 * Handles incoming `push` events and `notificationclick` navigation safely.
 */

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || "SpendWise – Budget Alert";
  const category = payload.category ? `${payload.category}: ` : "";
  const amountDetails =
    payload.spent !== undefined && payload.budget !== undefined
      ? ` (Spent: ${payload.spent} / Budget: ${payload.budget})`
      : "";

  const body =
    payload.body ||
    payload.message ||
    `${category}Your spending has reached a configured budget alert threshold.${amountDetails}`;

  const targetUrl =
    typeof payload.url === "string" && payload.url.startsWith("/")
      ? payload.url
      : "/budgets";

  const options = {
    body,
    icon: payload.icon || "/spendwise-logo.png",
    badge: payload.badge || "/spendwise-logo.png",
    tag: payload.tag || "spendwise-budget-alert",
    renotify: Boolean(payload.tag),
    data: {
      url: targetUrl,
      category: payload.category || null,
      budgetId: payload.budget_id || null,
    },
    actions: [
      {
        action: "open-budgets",
        title: "Open Budget",
      },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const rawUrl = event.notification.data?.url;
  const targetPath =
    typeof rawUrl === "string" && rawUrl.startsWith("/") ? rawUrl : "/budgets";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin)) {
            if ("focus" in client) {
              client.focus();
            }
            client.postMessage({
              type: "SPENDWISE_NAVIGATE",
              url: targetPath,
            });
            return client;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
