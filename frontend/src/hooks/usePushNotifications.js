import { useCallback, useEffect, useState } from "react";

const PUSH_PREF_KEY = "spendwise_budget_alerts_enabled";
const PUSH_SUB_KEY = "spendwise_push_subscription_preview";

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

function readStoredToggle() {
  try {
    return localStorage.getItem(PUSH_PREF_KEY) === "true";
  } catch {
    return false;
  }
}

function saveStoredToggle(enabled) {
  try {
    localStorage.setItem(PUSH_PREF_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage errors
  }
}

async function getActiveServiceWorkerRegistration() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }

  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;

  // In local dev where VitePWA SW isn't generated yet, register /sw-push.js directly
  try {
    const reg = await navigator.serviceWorker.register("/sw-push.js");
    return reg;
  } catch {
    return null;
  }
}

/**
 * Reusable hook for SpendWise Web Push Budget Alerts.
 * Handles permission checks, service worker registration, optional VAPID subscription,
 * and local test alert notifications without exposing private keys or inventing backend APIs.
 */
export function usePushNotifications() {
  const isBrowserSupported =
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator;
  const isPushManagerSupported =
    typeof window !== "undefined" && "PushManager" in window;

  const [permission, setPermission] = useState(getInitialPermission);
  const [isEnabled, setIsEnabled] = useState(
    () => readStoredToggle() && getInitialPermission() === "granted"
  );
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [subscriptionActive, setSubscriptionActive] = useState(false);

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY || "";

  useEffect(() => {
    if (!isBrowserSupported) return;
    let active = true;
    const syncState = async () => {
      const currentPerm = Notification.permission;
      if (active) setPermission(currentPerm);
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
        saveStoredToggle(false);
        setIsEnabled(false);
        setError(
          result === "denied"
            ? "Notification permission was denied. Enable notifications in your browser site settings."
            : "Notification permission was dismissed."
        );
        return false;
      }

      const registration = await getActiveServiceWorkerRegistration();
      if (!registration) {
        saveStoredToggle(true);
        setIsEnabled(true);
        setStatusMessage(
          "Browser permission granted, though Service Worker registration is unavailable in this session."
        );
        return true;
      }

      if (isPushManagerSupported && vapidPublicKey) {
        try {
          let sub = await registration.pushManager.getSubscription();
          if (!sub) {
            sub = await registration.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
            });
          }
          localStorage.setItem(PUSH_SUB_KEY, JSON.stringify(sub.toJSON()));
          setSubscriptionActive(true);
          setStatusMessage(
            "Browser push subscription created locally. Backend push registration & delivery endpoints are not yet configured."
          );
        } catch (subErr) {
          setStatusMessage(
            `Permission granted. Push subscription could not be registered (${subErr?.message || "check VAPID key"}).`
          );
        }
      } else {
        setStatusMessage(
          "Browser notification permission granted. Server-sent background Web Push requires a backend push subscription & VAPID sender endpoint."
        );
      }

      saveStoredToggle(true);
      setIsEnabled(true);
      return true;
    } catch (err) {
      setError(err?.message || "Could not enable browser notifications.");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [isBrowserSupported, isPushManagerSupported, vapidPublicKey]);

  const disableAlerts = useCallback(async () => {
    setError("");
    setStatusMessage("");
    setIsBusy(true);
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg && "pushManager" in reg) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await sub.unsubscribe();
        }
      }
      localStorage.removeItem(PUSH_SUB_KEY);
    } catch {
      // Ignore cleanup error
    } finally {
      saveStoredToggle(false);
      setSubscriptionActive(false);
      setIsEnabled(false);
      setIsBusy(false);
      setStatusMessage("Budget alerts disabled on this device.");
    }
  }, []);

  const toggleAlerts = useCallback(async () => {
    if (isEnabled) {
      await disableAlerts();
    } else {
      await enableAlerts();
    }
  }, [isEnabled, enableAlerts, disableAlerts]);

  const sendLocalTestAlert = useCallback(async () => {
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
      const title = "SpendWise – Budget Alert Test";
      const options = {
        body: "Food & Dining: Sample local alert — Spent ₹5,300 of ₹5,000 budget. Tap to open Budgets.",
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
        "Local test alert dispatched via browser Service Worker."
      );
      return true;
    } catch (err) {
      setError(err?.message || "Failed to show local test notification.");
      return false;
    } finally {
      setIsBusy(false);
    }
  }, [isBrowserSupported, enableAlerts]);

  return {
    isSupported: isBrowserSupported,
    isPushManagerSupported,
    permission,
    isEnabled,
    isBusy,
    subscriptionActive,
    hasVapidKey: Boolean(vapidPublicKey),
    error,
    statusMessage,
    enableAlerts,
    disableAlerts,
    toggleAlerts,
    sendLocalTestAlert,
  };
}
