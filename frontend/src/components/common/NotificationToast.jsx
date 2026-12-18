import { useNavigate } from "react-router-dom";
import { AlertOctagon, AlertTriangle, Bell, Info, X } from "lucide-react";
import { useNotifications } from "../../hooks/useNotifications";
import { formatCurrency } from "../../utils/currencyFormatter";

export function getNotificationStyle(type = "") {
  const lower = String(type).toLowerCase();
  if (lower.includes("exceeded")) {
    return {
      Icon: AlertOctagon,
      border: "border-[#E53935]/40",
      bg: "bg-white dark:bg-[#131C31]",
      iconWrap: "bg-[#E53935]/15 text-[#E53935]",
      badge: "bg-[#E53935]/12 text-[#E53935]",
      label: "Exceeded",
    };
  }
  if (lower.includes("warning")) {
    return {
      Icon: AlertTriangle,
      border: "border-[#F2B51D]/50",
      bg: "bg-white dark:bg-[#131C31]",
      iconWrap: "bg-[#F2B51D]/18 text-[#b58308] dark:text-amber-300",
      badge: "bg-[#F2B51D]/15 text-[#9c7006] dark:text-amber-300",
      label: "Warning",
    };
  }
  if (lower.includes("reached")) {
    return {
      Icon: Bell,
      border: "border-[#2864F0]/40",
      bg: "bg-white dark:bg-[#131C31]",
      iconWrap: "bg-[#2864F0]/15 text-[#2864F0]",
      badge: "bg-[#2864F0]/12 text-[#2864F0]",
      label: "Reached",
    };
  }
  return {
    Icon: Info,
    border: "border-[#2864F0]/35",
    bg: "bg-white dark:bg-[#131C31]",
    iconWrap: "bg-[#2864F0]/12 text-[#2864F0]",
    badge: "bg-[#2864F0]/12 text-[#2864F0]",
    label: "Alert",
  };
}

export default function NotificationToastContainer() {
  const { toasts, dismissToast, markAsRead } = useNotifications();
  const navigate = useNavigate();

  if (!toasts || toasts.length === 0) return null;

  const handleOpenBudget = (toast) => {
    markAsRead(toast.id);
    dismissToast(toast.id);
    navigate("/budgets");
  };

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 top-18 sm:inset-x-auto sm:right-6 z-50 flex flex-col gap-2.5 sm:w-96"
    >
      {toasts.map((toast) => {
        const style = getNotificationStyle(toast.type);
        const { Icon } = style;

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto rounded-2xl border-2 ${style.border} ${style.bg} p-3.5 shadow-xl animate-sw-fade-up`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.iconWrap}`}
              >
                <Icon className="h-4.5 w-4.5" />
              </div>

              <button
                type="button"
                onClick={() => handleOpenBudget(toast)}
                className="flex-1 min-w-0 text-left"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-xs font-extrabold text-[#16253B] dark:text-white truncate">
                    {toast.title}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${style.badge}`}
                  >
                    {style.label}
                  </span>
                </div>

                <p className="mt-1 text-xs text-[#64748B] dark:text-slate-300 leading-relaxed">
                  {toast.message}
                </p>

                {toast.spent_amount !== null && toast.budget_amount !== null ? (
                  <p className="mt-1.5 text-[11px] font-semibold text-[#16253B] dark:text-slate-200">
                    Spent {formatCurrency(toast.spent_amount)} /{" "}
                    {formatCurrency(toast.budget_amount)}
                    {toast.threshold_percentage !== null
                      ? ` (${Number(toast.threshold_percentage).toFixed(0)}%)`
                      : ""}
                  </p>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss toast"
                className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
