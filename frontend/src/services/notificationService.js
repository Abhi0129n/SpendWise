import api from "./api";

export async function getNotifications({ unreadOnly = false, limit = 50 } = {}) {
  const response = await api.get("/api/notifications", {
    params: { unread_only: unreadOnly, limit },
  });
  return response.data;
}

export async function markNotificationRead(notificationId) {
  const response = await api.patch(`/api/notifications/${notificationId}/read`);
  return response.data;
}

export async function markAllNotificationsRead() {
  const response = await api.post("/api/notifications/read-all");
  return response.data;
}

export async function deleteNotification(notificationId) {
  const response = await api.delete(`/api/notifications/${notificationId}`);
  return response.data;
}

export async function clearAllNotifications() {
  const response = await api.delete("/api/notifications");
  return response.data;
}

export async function getNotificationPreferences() {
  const response = await api.get("/api/notifications/preferences");
  return response.data;
}

export async function updateNotificationPreferences(payload) {
  const response = await api.put("/api/notifications/preferences", payload);
  return response.data;
}

export async function getVapidPublicKey() {
  const response = await api.get("/api/notifications/push/vapid-public-key");
  return response.data;
}

export async function registerPushSubscription(subscriptionPayload) {
  const response = await api.post(
    "/api/notifications/push/subscribe",
    subscriptionPayload
  );
  return response.data;
}

export async function unregisterPushSubscription(endpoint) {
  const response = await api.post("/api/notifications/push/unsubscribe", {
    endpoint,
  });
  return response.data;
}

export async function sendTestPushNotification() {
  const response = await api.post("/api/notifications/push/test");
  return response.data;
}
