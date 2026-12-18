import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  clearAllNotifications,
  deleteNotification,
  getNotificationPreferences,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateNotificationPreferences,
} from "../services/notificationService";
import { useAuth } from "./useAuth";

const NotificationContext = createContext(null);

const DEFAULT_PREFERENCES = {
  notifications_enabled: true,
  in_app_enabled: true,
  push_enabled: false,
  category_alerts_enabled: true,
  monthly_alerts_enabled: true,
  warning_enabled: true,
  reached_enabled: true,
  exceeded_enabled: true,
  warning_threshold: 80,
  monthly_budget_amount: null,
};

export function NotificationProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [toasts, setToasts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  const seenIdsRef = useRef(new Set());
  const initializedRef = useRef(false);
  const preferencesRef = useRef(DEFAULT_PREFERENCES);

  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const enqueueToasts = useCallback(
    (newItems) => {
      if (!Array.isArray(newItems) || newItems.length === 0) return;
      const prefs = preferencesRef.current;
      if (!prefs.notifications_enabled || !prefs.in_app_enabled) return;

      setToasts((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const additions = newItems.filter((item) => !existingIds.has(item.id));
        return [...additions, ...prev].slice(0, 4);
      });

      for (const item of newItems) {
        window.setTimeout(() => {
          dismissToast(item.id);
        }, 7500);
      }
    },
    [dismissToast]
  );

  const refreshNotifications = useCallback(
    async ({ showNewToasts = true } = {}) => {
      if (!isAuthenticated) return [];
      try {
        const data = await getNotifications({ limit: 50 });
        const list = Array.isArray(data) ? data : [];
        setNotifications(list);

        if (!initializedRef.current) {
          seenIdsRef.current = new Set(list.map((n) => n.id));
          initializedRef.current = true;
        } else {
          const newlyCreated = list.filter(
            (n) => !seenIdsRef.current.has(n.id) && !n.is_read
          );
          for (const n of list) {
            seenIdsRef.current.add(n.id);
          }
          if (showNewToasts && newlyCreated.length > 0) {
            enqueueToasts(newlyCreated);
          }
        }
        return list;
      } catch {
        return [];
      }
    },
    [isAuthenticated, enqueueToasts]
  );

  const refreshPreferences = useCallback(async () => {
    if (!isAuthenticated) return DEFAULT_PREFERENCES;
    try {
      const data = await getNotificationPreferences();
      if (data) {
        setPreferences(data);
        preferencesRef.current = data;
        return data;
      }
    } catch {
      // Keep defaults when unavailable
    }
    return preferencesRef.current;
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      setToasts([]);
      seenIdsRef.current = new Set();
      initializedRef.current = false;
      return;
    }

    let active = true;
    const init = async () => {
      setIsLoading(true);
      await refreshPreferences();
      if (active) {
        await refreshNotifications({ showNewToasts: false });
      }
      if (active) setIsLoading(false);
    };
    init();

    return () => {
      active = false;
    };
  }, [isAuthenticated, refreshPreferences, refreshNotifications]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    const handleDataMutation = () => {
      refreshNotifications({ showNewToasts: true });
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshNotifications({ showNewToasts: true });
      }
    };

    window.addEventListener("spendwise:transactions-updated", handleDataMutation);
    window.addEventListener("spendwise:notifications-updated", handleDataMutation);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener(
        "spendwise:transactions-updated",
        handleDataMutation
      );
      window.removeEventListener(
        "spendwise:notifications-updated",
        handleDataMutation
      );
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isAuthenticated, refreshNotifications]);

  const markAsRead = useCallback(async (notificationId) => {
    setNotifications((prev) =>
      prev.map((n) =>
        n.id === notificationId
          ? { ...n, is_read: true, read_at: n.read_at || new Date().toISOString() }
          : n
      )
    );
    try {
      const updated = await markNotificationRead(notificationId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? updated : n))
      );
    } catch {
      // Ignore transient mark-read failures
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    setNotifications((prev) =>
      prev.map((n) => ({
        ...n,
        is_read: true,
        read_at: n.read_at || new Date().toISOString(),
      }))
    );
    try {
      await markAllNotificationsRead();
    } catch {
      // Ignore
    }
  }, []);

  const removeNotification = useCallback(
    async (notificationId) => {
      setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
      dismissToast(notificationId);
      try {
        await deleteNotification(notificationId);
      } catch {
        refreshNotifications({ showNewToasts: false });
      }
    },
    [dismissToast, refreshNotifications]
  );

  const clearAll = useCallback(async () => {
    setNotifications([]);
    setToasts([]);
    try {
      await clearAllNotifications();
    } catch {
      refreshNotifications({ showNewToasts: false });
    }
  }, [refreshNotifications]);

  const savePreferences = useCallback(
    async (updates) => {
      const updated = await updateNotificationPreferences(updates);
      setPreferences(updated);
      preferencesRef.current = updated;
      await refreshNotifications({ showNewToasts: true });
      return updated;
    },
    [refreshNotifications]
  );

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      preferences,
      toasts,
      isLoading,
      refreshNotifications,
      refreshPreferences,
      savePreferences,
      markAsRead,
      markAllAsRead,
      removeNotification,
      clearAll,
      dismissToast,
    }),
    [
      notifications,
      unreadCount,
      preferences,
      toasts,
      isLoading,
      refreshNotifications,
      refreshPreferences,
      savePreferences,
      markAsRead,
      markAllAsRead,
      removeNotification,
      clearAll,
      dismissToast,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error("useNotifications must be used within a NotificationProvider");
  }
  return ctx;
}
