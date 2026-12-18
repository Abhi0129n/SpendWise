import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useNotifications } from "../../hooks/useNotifications";
import { formatCurrency } from "../../utils/currencyFormatter";
import BrandLogo from "../common/BrandLogo";
import InstallAppButton from "../common/InstallAppButton";
import { getNotificationStyle } from "../common/NotificationToast";
import ProfileMenuSheet from "./ProfileMenuSheet";

const ROUTE_TITLES = {
  "/dashboard": "Dashboard",
  "/transactions": "Transactions",
  "/categories": "Categories",
  "/budgets": "Budget",
  "/insights": "AI Insights",
  "/settings": "Profile & Settings",
};

function formatDateTime(isoString) {
  if (!isoString) return "";
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Navbar() {
  const { user } = useAuth();
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAll,
  } = useNotifications();

  const location = useLocation();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const popoverRef = useRef(null);

  const pageTitle = ROUTE_TITLES[location.pathname] || "SpendWise";
  const initials = (user?.full_name || user?.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [notifOpen]);

  const handleNotificationClick = (item) => {
    markAsRead(item.id);
    setNotifOpen(false);
    navigate("/budgets");
  };

  return (
    <>
      <header className="sw-gradient-header sticky top-0 z-20 flex h-15 items-center justify-between px-4 sm:px-6 lg:px-8 text-white shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 lg:hidden min-w-0"
          >
            <BrandLogo size="sm" />
            <span className="truncate text-base font-extrabold tracking-tight">
              SpendWise
            </span>
          </Link>

          <h2 className="hidden lg:block text-lg font-bold tracking-tight truncate">
            {pageTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <InstallAppButton variant="header" className="lg:hidden" />

          {/* Notification Bell & Persistent History Popover */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Budget notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/12 hover:bg-white/22 active:scale-95 transition-all"
            >
              <Bell className="h-4.5 w-4.5 text-white" />
              {unreadCount > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E53935] px-1 text-[10px] font-extrabold text-white ring-2 ring-[#0F172A]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </button>

            {notifOpen ? (
              <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-4 text-[#16253B] dark:text-slate-100 shadow-2xl animate-sw-fade-up z-50">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-sm font-bold">Notifications</h3>
                    <p className="text-[11px] text-[#64748B]">
                      {unreadCount} unread · {notifications.length} total
                    </p>
                  </div>

                  {notifications.length > 0 ? (
                    <div className="flex items-center gap-1.5">
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={markAllAsRead}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#10B981] hover:bg-[#10B981]/10"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Read all
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={clearAll}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#E53935] hover:bg-[#E53935]/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Clear
                      </button>
                    </div>
                  ) : null}
                </div>

                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#64748B]">
                    No budget threshold alerts yet. All budgets are within limits.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2 max-h-80 overflow-y-auto pr-0.5">
                    {notifications.map((item) => {
                      const style = getNotificationStyle(item.type);
                      const { Icon } = style;
                      return (
                        <li
                          key={item.id}
                          className={`group flex items-start gap-2.5 rounded-2xl border p-2.5 text-xs transition-colors ${
                            item.is_read
                              ? "border-slate-100 dark:border-slate-800 bg-[#F5F7FA]/60 dark:bg-slate-800/40"
                              : "border-[#10B981]/30 bg-[#10B981]/5 dark:bg-slate-800/80"
                          }`}
                        >
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${style.iconWrap}`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleNotificationClick(item)}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-bold text-[#16253B] dark:text-white truncate">
                                {item.category_name || item.title}
                              </span>
                              {!item.is_read ? (
                                <span
                                  className="h-2 w-2 shrink-0 rounded-full bg-[#10B981]"
                                  aria-label="Unread"
                                />
                              ) : null}
                            </div>

                            <p className="mt-0.5 text-[#64748B] dark:text-slate-300 leading-snug">
                              {item.message}
                            </p>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-medium text-[#64748B]">
                              {item.spent_amount !== null &&
                              item.budget_amount !== null ? (
                                <span>
                                  {formatCurrency(item.spent_amount, {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 0,
                                  })}{" "}
                                  /{" "}
                                  {formatCurrency(item.budget_amount, {
                                    minimumFractionDigits: 0,
                                    maximumFractionDigits: 0,
                                  })}
                                  {item.threshold_percentage !== null
                                    ? ` (${Number(item.threshold_percentage).toFixed(0)}%)`
                                    : ""}
                                </span>
                              ) : null}
                              <span>{formatDateTime(item.created_at)}</span>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => removeNotification(item.id)}
                            aria-label="Clear notification"
                            className="rounded-lg p-1 text-[#64748B] hover:bg-[#E53935]/10 hover:text-[#E53935]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5">
                  <Link
                    to="/settings#budget-notification-settings"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-semibold text-[#64748B] hover:text-[#16253B] dark:hover:text-white"
                  >
                    Alert Settings
                  </Link>
                  <Link
                    to="/budgets"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-bold text-[#10B981] hover:underline"
                  >
                    Open Budgets
                  </Link>
                </div>
              </div>
            ) : null}
          </div>

          {/* User Profile Avatar -> Opens Profile & Settings Menu */}
          <button
            type="button"
            onClick={() => setProfileMenuOpen(true)}
            aria-label="Open profile and account settings"
            className="flex items-center gap-2 rounded-full bg-white/12 hover:bg-white/22 p-1 pr-2.5 sm:pr-3 transition-all active:scale-95"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#10B981] text-xs font-extrabold text-white shadow-xs">
              {initials}
            </div>
            <div className="hidden sm:block text-left leading-tight">
              <p className="text-xs font-semibold text-white max-w-[120px] truncate">
                {user?.full_name || "SpendWise User"}
              </p>
              <p className="text-[10px] text-white/75">{user?.currency || "INR"}</p>
            </div>
          </button>
        </div>
      </header>

      <ProfileMenuSheet
        isOpen={profileMenuOpen}
        onClose={() => setProfileMenuOpen(false)}
      />
    </>
  );
}
