import { Bell, BellOff, CheckCircle2, Info, Send } from "lucide-react";
import { usePushNotifications } from "../../hooks/usePushNotifications";

const PERMISSION_BADGES = {
  granted: {
    label: "Allowed",
    classes: "bg-[#10B981]/15 text-[#059669] dark:text-[#34D399]",
  },
  denied: {
    label: "Blocked",
    classes: "bg-[#E53935]/12 text-[#E53935]",
  },
  default: {
    label: "Not Requested",
    classes: "bg-[#F2B51D]/15 text-[#9c7006] dark:text-amber-300",
  },
  unsupported: {
    label: "Unsupported",
    classes: "bg-slate-200 dark:bg-slate-800 text-[#64748B]",
  },
};

export default function BudgetAlertsCard({ compact = false }) {
  const {
    isSupported,
    permission,
    isEnabled,
    isBusy,
    hasVapidKey,
    error,
    statusMessage,
    toggleAlerts,
    sendLocalTestAlert,
  } = usePushNotifications();

  const badge = PERMISSION_BADGES[permission] || PERMISSION_BADGES.default;

  return (
    <section
      id="budget-push-alerts"
      className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
              isEnabled
                ? "bg-[#10B981]/15 text-[#10B981]"
                : "bg-[#F5F7FA] dark:bg-slate-800 text-[#64748B]"
            }`}
          >
            {isEnabled ? (
              <Bell className="h-5 w-5" />
            ) : (
              <BellOff className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#16253B] dark:text-white">
              Web Push Budget Alerts
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Enable browser notifications &amp; test local service worker alerts
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${badge.classes}`}
        >
          Permission: {badge.label}
        </span>
      </div>

      {/* Enable Budget Alerts Toggle */}
      <div className="flex items-center justify-between gap-4 rounded-2xl bg-[#F5F7FA] dark:bg-slate-800/60 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#16253B] dark:text-white">
            Enable Budget Alerts
          </p>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Requests browser permission only when toggled on
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={isEnabled}
          aria-label="Enable Budget Alerts"
          disabled={!isSupported || isBusy}
          onClick={toggleAlerts}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
            isEnabled ? "bg-[#10B981]" : "bg-slate-300 dark:bg-slate-700"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
              isEnabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-[#E53935]/30 bg-[#E53935]/10 px-3.5 py-2.5 text-xs font-medium text-[#C62828] dark:text-red-300"
        >
          {error}
        </p>
      ) : null}

      {statusMessage ? (
        <p className="flex items-start gap-2 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-3.5 py-2.5 text-xs font-medium text-[#059669] dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#10B981]" />
          <span>{statusMessage}</span>
        </p>
      ) : null}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
        <div className="flex items-start gap-2 text-xs text-[#64748B] dark:text-slate-400">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#10B981]" />
          <span>
            {compact
              ? "Server-triggered background push requires backend VAPID subscription & delivery endpoints."
              : `Service worker push & click handlers are active. ${
                  hasVapidKey
                    ? "VAPID public key detected; backend push sender endpoint is still required for remote alerts."
                    : "Configure backend push subscription + VAPID sender endpoints to receive remote budget alerts when the app is closed."
                }`}
          </span>
        </div>

        <button
          type="button"
          disabled={!isSupported || isBusy}
          onClick={sendLocalTestAlert}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#059669] active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Send Local Test Alert</span>
        </button>
      </div>
    </section>
  );
}
