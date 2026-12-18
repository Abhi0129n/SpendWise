import { useCallback, useEffect, useState } from "react";
import {
  getVapidPublicKey,
  registerPushSubscription,
  sendTestPushNotification,
  unregisterPushSubscription,
  updateNotificationPreferences,
} from "../services/notificationService";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function getInitialPermission() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

async function getActiveServiceWorkerRegistration() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;

  try {
    const reg = await navigator.serviceWorker.register("/sw-push.js");
    return reg;
  } catch {
    return null;
  }
}

/**
 * Reusable hook for SpendWise Web Push Budget Alerts.
 * Integrates browser PushManager + /sw-push.js with the authenticated backend
 * push subscription & preference APIs (without ever exposing private VAPID keys).
 */
export function usePushNotifications({
  onPreferencesSynced,
  initialEnabled = false,
} = {}) {
  const isBrowserSupported =
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator;
  const isPushManagerSupported =
    typeof window !== "undefined" && "PushManager" in window;

  const [permission, setPermission] = useState(getInitialPermission);
  const [isEnabled, setIsEnabled] = useState(
    () => Boolean(initialEnabled) && getInitialPermission() === "granted"
  );
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [serverPushConfigured, setServerPushConfigured] = useState(false);

  const envVapidKey = import.meta.env.VITE_VAPID_PUBLIC_KEY || "";

  useEffect(() => {
    setIsEnabled(Boolean(initialEnabled) && permission === "granted");
  }, [initialEnabled, permission]);

  useEffect(() => {
    if (!isBrowserSupported) return undefined;
    let active = true;

    const syncState = async () => {
      const currentPerm = Notification.permission;
      if (active) setPermission(currentPerm);

      try {
        const keyRes = await getVapidPublicKey().catch(() => null);
        if (active && keyRes) {
          setServerPushConfigured(Boolean(keyRes.push_configured));
        }
      } catch {
        // Ignore non-fatal key lookup errors
      }

      if (currentPerm !== "granted") {
        if (active) setIsEnabled(false);
        return;
      }

      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && "pushManager" in reg) {
          const existingSub = await reg.pushManager.getSubscription();
          if (active) setSubscriptionActive(Boolean(existingSub));
        }
      } catch {
        // Ignore non-fatal SW inspection errors
      }
    };

    syncState();
    return () => {
      active = false;
    };
  }, [isBrowserSupported]);

  const enableAlerts = useCallback(async () => {
    setError("");
    setStatusMessage("");

    if (!isBrowserSupported) {
      setPermission("unsupported");
      setError("Notifications are not supported in this browser.");
      return false;
    }

    setIsBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);

      if (result !== "granted") {
        await updateNotificationPreferences({ push_enabled: false }).catch(() => null);
        onPreferencesSynced?.({ push_enabled: false });
        setIsEnabled(false);
        setError(
          result === "denied"
            ? "Notification permission was denied. Enable notifications in your browser site settings."
            : "Notification permission was dismissed."
        );
        return false;
      }

      let publicKey = envVapidKey;
      let isServerConfigured = Boolean(envVapidKey);
      try {
        const serverKeyData = await getVapidPublicKey();
        if (serverKeyData?.public_key) {
          publicKey = serverKeyData.public_key;
        }
        isServerConfigured = Boolean(serverKeyData?.push_configured && publicKey);
        setServerPushConfigured(isServerConfigured);
      } catch {
        // Keep env fallback if server check fails
      }

      const registration = await getActiveServiceWorkerRegistration();
      if (registration && isPushManagerSupported && publicKey) {
        try {
          let sub = await registration.pushManager.getSubscription();
          if (!sub) {
            sub = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(publicKey),
            });
          }
          const subJson = sub.toJSON();
          await registerPushSubscription({
            endpoint: subJson.endpoint,
            keys: {
              p256dh: subJson.keys?.p256dh || "",
              auth: subJson.keys?.auth || "",
            },
            user_agent: navigator.userAgent?.slice(0, 250) || null,
          });
          setSubscriptionActive(true);
          setStatusMessage(
            "Mobile Web Push subscription registered with SpendWise server. Background & closed-app alerts are active."
          );
        } catch (subErr) {
          setStatusMessage(
            `Browser permission granted, but push subscription registration could not complete (${subErr?.message || "check VAPID configuration"}).`
          );
        }
      } else {
        setStatusMessage(
          "Browser permission granted. Add VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY on the backend to deliver background Web Push when the app is closed."
        );
      }

      await updateNotificationPreferences({ push_enabled: true }).catch(() => null);
      onPreferencesSynced?.({ push_enabled: true });
      setIsEnabled(true);
      return true;
    } catch (err) {
      setError(err?.message || "Could not enable browser notifications.");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [
    isBrowserSupported,
    isPushManagerSupported,
    envVapidKey,
    onPreferencesSynced,
  ]);

  const disableAlerts = useCallback(async () => {
    setError("");
    setStatusMessage("");
    setIsBusy(true);
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg && "pushManager" in reg) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await unregisterPushSubscription(sub.endpoint).catch(() => null);
          await sub.unsubscribe();
        }
      }
      await updateNotificationPreferences({ push_enabled: false }).catch(() => null);
      onPreferencesSynced?.({ push_enabled: false });
    } catch {
      // Ignore cleanup errors
    } finally {
      setSubscriptionActive(false);
      setIsEnabled(false);
      setIsBusy(false);
      setStatusMessage("Push notifications disabled on this device.");
    }
  }, [onPreferencesSynced]);

  const toggleAlerts = useCallback(async () => {
    if (isEnabled) {
      await disableAlerts();
    } else {
      await enableAlerts();
    }
  }, [isEnabled, enableAlerts, disableAlerts]);

  const sendTestAlert = useCallback(async () => {
    setError("");
    setStatusMessage("");

    if (!isBrowserSupported) {
      setError("Browser notifications are not supported on this device.");
      return false;
    }

    if (Notification.permission !== "granted") {
      const granted = await enableAlerts();
      if (!granted) return false;
    }

    setIsBusy(true);
    try {
      if (serverPushConfigured && subscriptionActive) {
        const res = await sendTestPushNotification();
        if (res?.sent > 0) {
          setStatusMessage(
            "End-to-end Web Push test alert sent via SpendWise backend."
          );
          return true;
        }
      }

      const title = "SpendWise – Budget Alert Test";
      const options = {
        body: "Food & Dining: Local Service Worker test — Spent ₹5,300 of ₹5,000 budget. Tap to open Budgets.",
        icon: "/spendwise-logo.png",
        badge: "/spendwise-logo.png",
        tag: "spendwise-local-test",
        data: { url: "/budgets" },
        actions: [{ action: "open-budgets", title: "Open Budget" }],
      };

      const registration = await getActiveServiceWorkerRegistration();
      if (registration && typeof registration.showNotification === "function") {
        await registration.showNotification(title, options);
      } else {
        const notif = new Notification(title, {
          body: options.body,
          icon: options.icon,
          tag: options.tag,
        });
        notif.onclick = () => {
          window.focus();
          window.location.assign("/budgets");
        };
      }

      setStatusMessage(
        serverPushConfigured
          ? "Local Service Worker test alert dispatched."
          : "Local Service Worker test alert dispatched (configure backend VAPID keys for remote closed-app Web Push)."
      );
      return true;
    } catch (err) {
      setError(err?.message || "Failed to send test notification.");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [
    isBrowserSupported,
    enableAlerts,
    serverPushConfigured,
    subscriptionActive,
  ]);

  return {
    isSupported: isBrowserSupported,
    isPushManagerSupported,
    permission,
    isEnabled,
    isBusy,
    subscriptionActive,
    hasVapidKey: serverPushConfigured || Boolean(envVapidKey),
    error,
    statusMessage,
    enableAlerts,
    disableAlerts,
    toggleAlerts,
    sendLocalTestAlert: sendTestAlert,
  };
}
