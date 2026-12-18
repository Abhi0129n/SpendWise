import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  CreditCard,
  Globe,
  Lock,
  LogOut,
  Moon,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import BudgetAlertsCard from "../components/common/BudgetAlertsCard";
import ConfirmDialog from "../components/common/ConfirmDialog";
import { getNotificationStyle } from "../components/common/NotificationToast";
import { useAuth } from "../hooks/useAuth";
import { useNotifications } from "../hooks/useNotifications";
import { useTheme } from "../hooks/useTheme";
import { formatCurrency } from "../utils/currencyFormatter";
import { formatDate } from "../utils/dateFormatter";

const PREFS_KEY = "spendwise_user_preferences";
const THRESHOLD_PRESETS = [50, 75, 80, 90, 100];

function loadLocalPreferences(defaultCurrency = "INR") {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore parse/storage errors
  }
  return {
    currency: defaultCurrency,
    language: "English (India)",
    expenseReminders: true,
    analyticsPrivacy: true,
  };
}

function ToggleRow({ icon: Icon, label, description, checked, onChange, disabled = false }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="flex items-start gap-3 min-w-0">
        {Icon ? (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#10B981]">
            <Icon className="h-4 w-4" />
          </div>
        ) : null}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#16253B] dark:text-white">
            {label}
          </p>
          {description ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
          checked ? "bg-[#10B981]" : "bg-slate-300 dark:bg-slate-700"
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export default function Settings() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const {
    notifications,
    unreadCount,
    preferences: alertPrefs,
    savePreferences,
    markAsRead,
    markAllAsRead,
    removeNotification,
    clearAll,
  } = useNotifications();

  const navigate = useNavigate();
  const location = useLocation();

  const [localPrefs, setLocalPrefs] = useState(() =>
    loadLocalPreferences(user?.currency || "INR")
  );
  const [monthlyBudgetInput, setMonthlyBudgetInput] = useState(() =>
    alertPrefs?.monthly_budget_amount
      ? String(Number(alertPrefs.monthly_budget_amount))
      : ""
  );
  const [customThreshold, setCustomThreshold] = useState(() =>
    String(Number(alertPrefs?.warning_threshold ?? 80))
  );

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(user?.full_name || "");
  const [feedback, setFeedback] = useState("");
  const [backendNotice, setBackendNotice] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const [deleteStep, setDeleteStep] = useState(0);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteNotice, setDeleteNotice] = useState("");

  useEffect(() => {
    setMonthlyBudgetInput(
      alertPrefs?.monthly_budget_amount
        ? String(Number(alertPrefs.monthly_budget_amount))
        : ""
    );
    setCustomThreshold(String(Number(alertPrefs?.warning_threshold ?? 80)));
  }, [alertPrefs?.monthly_budget_amount, alertPrefs?.warning_threshold]);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace("#", "");
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  }, [location.hash]);

  const initials = (user?.full_name || user?.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const updateLocalPref = (key, value) => {
    setLocalPrefs((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setFeedback("Preferences saved.");
  };

  const handleBackendAlertToggle = async (field, value) => {
    setFeedback("");
    try {
      await savePreferences({ [field]: value });
      setFeedback("Budget notification preferences updated.");
    } catch {
      setBackendNotice("Failed to update notification preferences.");
    }
  };

  const handleThresholdSelect = async (pct) => {
    setCustomThreshold(String(pct));
    try {
      await savePreferences({ warning_threshold: pct });
      setFeedback(`Warning threshold updated to ${pct}%.`);
    } catch {
      setBackendNotice("Failed to update warning threshold.");
    }
  };

  const handleMonthlyBudgetSave = async (e) => {
    e.preventDefault();
    const numeric = Number(monthlyBudgetInput);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    try {
      await savePreferences({ monthly_budget_amount: numeric });
      setFeedback("Overall monthly budget target updated and checked.");
    } catch {
      setBackendNotice("Failed to update monthly budget target.");
    }
  };

  const handleProfileSave = (e) => {
    e.preventDefault();
    setBackendNotice(
      "Profile update endpoint (PUT /api/auth/me) is not yet available on the backend. Your account record remains unchanged."
    );
    setEditingProfile(false);
  };

  const handlePasswordChange = (e) => {
    e.preventDefault();
    setBackendNotice(
      "Password change endpoint is not yet implemented on the backend. Your existing credentials remain active."
    );
    setCurrentPassword("");
    setNewPassword("");
  };

  const handleDeleteFinalConfirm = () => {
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") return;
    setDeleteStep(0);
    setDeleteConfirmText("");
    setDeleteNotice(
      "No account data was deleted. Account deletion requires a dedicated backend endpoint that is not yet implemented."
    );
  };

  const handleConfirmLogout = () => {
    setLogoutConfirmOpen(false);
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Profile Header */}
      <section
        id="profile"
        className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#10B981] text-xl font-extrabold text-white shadow-sm">
              {initials}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl sm:text-2xl font-extrabold tracking-tight">
                {user?.full_name || "SpendWise User"}
              </h1>
              <p className="truncate text-xs sm:text-sm text-white/85">
                {user?.email}
              </p>
              <p className="mt-1 text-[11px] font-medium text-white/75">
                Member since {formatDate(user?.created_at)} ·{" "}
                {user?.currency || "INR"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setEditingProfile((prev) => !prev)}
            className="self-start sm:self-auto rounded-2xl bg-[#10B981] hover:bg-[#059669] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors"
          >
            {editingProfile ? "Close Editor" : "Edit Profile"}
          </button>
        </div>
      </section>

      {feedback ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm font-semibold text-[#059669] dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {backendNotice ? (
        <div className="rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-xs sm:text-sm text-[#059669] dark:text-emerald-300">
          {backendNotice}
        </div>
      ) : null}

      {/* Budget Threshold Notification Settings (Server-Persisted) */}
      <section
        id="budget-notification-settings"
        className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/12 text-[#10B981]">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#16253B] dark:text-white">
              Budget Notification Settings
            </h2>
            <p className="text-xs text-[#64748B]">
              Configure automatic warning, 100% reached, and exceeded alerts
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <ToggleRow
            icon={Bell}
            label="Enable Budget Notifications"
            description="Master toggle for all automatic threshold alerts"
            checked={Boolean(alertPrefs?.notifications_enabled)}
            onChange={(val) =>
              handleBackendAlertToggle("notifications_enabled", val)
            }
          />
          <ToggleRow
            label="Enable In-App Notifications"
            description="Show live toast banners and notification history inside SpendWise"
            checked={Boolean(alertPrefs?.in_app_enabled)}
            disabled={!alertPrefs?.notifications_enabled}
            onChange={(val) => handleBackendAlertToggle("in_app_enabled", val)}
          />
          <ToggleRow
            label="Enable Category Budget Alerts"
            description="Monitor each category budget independently"
            checked={Boolean(alertPrefs?.category_alerts_enabled)}
            disabled={!alertPrefs?.notifications_enabled}
            onChange={(val) =>
              handleBackendAlertToggle("category_alerts_enabled", val)
            }
          />
          <ToggleRow
            label="Enable Monthly Budget Alerts"
            description="Monitor your overall monthly spending budget"
            checked={Boolean(alertPrefs?.monthly_alerts_enabled)}
            disabled={!alertPrefs?.notifications_enabled}
            onChange={(val) =>
              handleBackendAlertToggle("monthly_alerts_enabled", val)
            }
          />
          <ToggleRow
            label="Early Budget Warning"
            description="Alert when spending reaches your warning threshold percentage"
            checked={Boolean(alertPrefs?.warning_enabled)}
            disabled={!alertPrefs?.notifications_enabled}
            onChange={(val) => handleBackendAlertToggle("warning_enabled", val)}
          />
          <ToggleRow
            label="Budget Reached Notifications"
            description="Alert when spending reaches exactly 100% of a budget"
            checked={Boolean(alertPrefs?.reached_enabled)}
            disabled={!alertPrefs?.notifications_enabled}
            onChange={(val) => handleBackendAlertToggle("reached_enabled", val)}
          />
          <ToggleRow
            label="Budget Exceeded Notifications"
            description="Alert immediately when spending crosses above 100%"
            checked={Boolean(alertPrefs?.exceeded_enabled)}
            disabled={!alertPrefs?.notifications_enabled}
            onChange={(val) =>
              handleBackendAlertToggle("exceeded_enabled", val)
            }
          />
        </div>

        {/* Warning Threshold Selector */}
        <div className="rounded-2xl bg-[#F5F7FA] dark:bg-slate-800/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#16253B] dark:text-white">
                Warning Threshold Percentage
              </p>
              <p className="text-xs text-[#64748B]">
                Choose when early monthly budget warnings should trigger
              </p>
            </div>
            <span className="rounded-full bg-[#F2B51D]/18 px-3 py-1 text-xs font-extrabold text-[#9c7006] dark:text-amber-300">
              {Number(alertPrefs?.warning_threshold ?? 80)}%
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {THRESHOLD_PRESETS.map((pct) => {
              const active = Number(alertPrefs?.warning_threshold ?? 80) === pct;
              return (
                <button
                  key={pct}
                  type="button"
                  onClick={() => handleThresholdSelect(pct)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                    active
                      ? "bg-[#10B981] text-white shadow-xs"
                      : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[#16253B] dark:text-slate-200 hover:border-[#10B981]"
                  }`}
                >
                  {pct}%
                </button>
              );
            })}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = Number(customThreshold);
                if (val > 0 && val <= 100) handleThresholdSelect(val);
              }}
              className="flex items-center gap-1.5 ml-auto"
            >
              <input
                type="number"
                min="1"
                max="100"
                value={customThreshold}
                onChange={(e) => setCustomThreshold(e.target.value)}
                aria-label="Custom warning threshold percentage"
                className="w-18 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-center"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#0F172A] dark:bg-[#10B981] px-3 py-1.5 text-xs font-bold text-white"
              >
                Apply
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Mobile Web Push Notifications Card */}
      <BudgetAlertsCard />

      {/* Persistent In-App Notification History */}
      <section
        id="notification-history"
        className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#16253B] dark:text-white">
              Notification History
            </h2>
            <p className="text-xs text-[#64748B]">
              {unreadCount} unread · Tap any alert to inspect your Budgets
            </p>
          </div>

          {notifications.length > 0 ? (
            <div className="flex items-center gap-2">
              {unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#10B981]/12 px-3 py-1.5 text-xs font-bold text-[#059669] dark:text-[#34D399]"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              ) : null}
              <button
                type="button"
                onClick={clearAll}
                className="inline-flex items-center gap-1 rounded-xl bg-[#E53935]/10 px-3 py-1.5 text-xs font-bold text-[#E53935]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear all
              </button>
            </div>
          ) : null}
        </div>

        {notifications.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 py-8 text-center text-xs text-[#64748B]">
            No budget notifications recorded yet.
          </p>
        ) : (
          <ul className="space-y-2.5 max-h-96 overflow-y-auto">
            {notifications.map((item) => {
              const style = getNotificationStyle(item.type);
              const { Icon } = style;
              return (
                <li
                  key={item.id}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                    item.is_read
                      ? "border-slate-100 dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-800/40"
                      : "border-[#10B981]/30 bg-[#10B981]/5 dark:bg-slate-800/80"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.iconWrap}`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      markAsRead(item.id);
                      navigate("/budgets");
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#16253B] dark:text-white">
                        {item.title}
                      </span>
                      {!item.is_read ? (
                        <span className="rounded-full bg-[#10B981] px-2 py-0.5 text-[10px] font-bold text-white">
                          New
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-[#64748B] dark:text-slate-300">
                      {item.message}
                    </p>
                    <p className="mt-1.5 text-[11px] font-medium text-[#64748B]">
                      {item.category_name || "Monthly Budget"}
                      {item.spent_amount !== null && item.budget_amount !== null
                        ? ` · ${formatCurrency(item.spent_amount)} / ${formatCurrency(
                            item.budget_amount
                          )}`
                        : ""}
                      {" · "}
                      {new Date(item.created_at).toLocaleString("en-IN")}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => removeNotification(item.id)}
                    aria-label="Delete notification"
                    className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#E53935]/10 hover:text-[#E53935]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Personal Information */}
      <section
        id="personal-info"
        className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-[#16253B] dark:text-white">
            Personal Information
          </h2>
          {!editingProfile ? (
            <button
              type="button"
              onClick={() => setEditingProfile(true)}
              className="text-xs font-bold text-[#10B981] hover:underline"
            >
              Edit
            </button>
          ) : null}
        </div>

        {editingProfile ? (
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ""}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/50 px-3.5 py-2.5 text-sm text-[#64748B]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-2xl bg-[#10B981] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#059669]"
            >
              Save Profile
            </button>
          </form>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-slate-800/60 p-3.5">
              <p className="text-xs text-[#64748B]">Full Name</p>
              <p className="mt-0.5 font-semibold text-[#16253B] dark:text-white">
                {user?.full_name || "SpendWise User"}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F5F7FA] dark:bg-slate-800/60 p-3.5">
              <p className="text-xs text-[#64748B]">Email Address</p>
              <p className="mt-0.5 font-semibold text-[#16253B] dark:text-white truncate">
                {user?.email || "—"}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* App Preferences */}
      <section
        id="app-preferences"
        className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs"
      >
        <h2 className="text-base font-bold text-[#16253B] dark:text-white mb-2">
          App &amp; Privacy Settings
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <ToggleRow
            icon={isDark ? Moon : Sun}
            label="Dark Mode"
            description="Switch between light fintech theme and dark mode"
            checked={isDark}
            onChange={toggleTheme}
          />
          <ToggleRow
            icon={Shield}
            label="Privacy Mode"
            description="Keep personal financial summaries local to your active session"
            checked={localPrefs.analyticsPrivacy}
            onChange={(val) => updateLocalPref("analyticsPrivacy", val)}
          />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#10B981]">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#16253B] dark:text-white">
                  Language
                </p>
                <p className="text-xs text-[#64748B]">Display language</p>
              </div>
            </div>
            <select
              value={localPrefs.language}
              onChange={(e) => updateLocalPref("language", e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-2 text-sm font-medium"
            >
              <option>English (India)</option>
              <option>English (US)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Currency & Monthly Budget Preferences */}
      <section
        id="financial-preferences"
        className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs"
      >
        <h2 className="text-base font-bold text-[#16253B] dark:text-white mb-2">
          Currency &amp; Financial Preferences
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#10B981]">
                <CreditCard className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#16253B] dark:text-white">
                  Default Currency
                </p>
                <p className="text-xs text-[#64748B]">
                  Used for formatting balances and budgets
                </p>
              </div>
            </div>
            <select
              value={localPrefs.currency}
              onChange={(e) => updateLocalPref("currency", e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>

          <form
            onSubmit={handleMonthlyBudgetSave}
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3"
          >
            <div>
              <p className="text-sm font-semibold text-[#16253B] dark:text-white">
                Overall Monthly Spending Budget (₹)
              </p>
              <p className="text-xs text-[#64748B]">
                Monitored automatically for monthly warning, reached, and exceeded alerts
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                step="1"
                value={monthlyBudgetInput}
                onChange={(e) => setMonthlyBudgetInput(e.target.value)}
                placeholder="10000"
                className="w-full sm:w-36 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
              />
              <button
                type="submit"
                disabled={!monthlyBudgetInput}
                className="rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#059669] disabled:opacity-45"
              >
                Save
              </button>
            </div>
          </form>

          <ToggleRow
            icon={Bell}
            label="Expense Reminders"
            description="Daily reminder preference to log cash & UPI transactions"
            checked={localPrefs.expenseReminders}
            onChange={(val) => updateLocalPref("expenseReminders", val)}
          />
        </div>
      </section>

      {/* Security & Logout */}
      <section
        id="security"
        className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#10B981]/12 text-[#10B981]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#16253B] dark:text-white">
                Security &amp; Change Password
              </h2>
              <p className="text-xs text-[#64748B]">
                Authenticated via active JWT Bearer session
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/12 px-2.5 py-1 text-xs font-bold text-[#10B981]">
            <User className="h-3.5 w-3.5" />
            Active
          </span>
        </div>

        <form
          onSubmit={handlePasswordChange}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2"
        >
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password"
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#10B981] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#059669] transition-colors"
          >
            Update Password
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="inline-flex items-center gap-2 rounded-2xl border border-[#E53935]/30 bg-[#E53935]/8 px-4 py-2.5 text-sm font-bold text-[#E53935] hover:bg-[#E53935]/15 transition-colors"
          >
            <LogOut className="h-4 w-4 text-[#E53935]" />
            Logout of SpendWise
          </button>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="rounded-3xl border border-[#E53935]/35 bg-[#E53935]/6 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#E53935]">Danger Zone</h2>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
              Permanently delete your SpendWise account and associated data.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteNotice("");
              setDeleteStep(1);
            }}
            className="inline-flex items-center justify-center gap-2 self-start sm:self-auto rounded-2xl bg-[#E53935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#C62828] active:scale-95 transition-all"
          >
            <Trash2 className="h-4 w-4" />
            Delete Account
          </button>
        </div>

        {deleteNotice ? (
          <p className="mt-3 rounded-xl bg-white dark:bg-[#131C31] px-3.5 py-2.5 text-xs font-medium text-[#16253B] dark:text-slate-200 border border-[#E53935]/30">
            {deleteNotice}
          </p>
        ) : null}
      </section>

      {/* Logout Confirmation */}
      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        title="Confirm Logout"
        message="Are you sure you want to log out of SpendWise?"
        confirmLabel="Logout"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />

      {/* Two-step Delete Account Confirmation Modal */}
      {deleteStep > 0 ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 shadow-2xl animate-sw-fade-up">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E53935]/15 text-[#E53935]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#16253B] dark:text-white">
                  {deleteStep === 1
                    ? "Delete Account Permanently?"
                    : "Final Confirmation Required"}
                </h3>
                <p className="mt-1.5 text-sm text-[#64748B] dark:text-slate-400 leading-relaxed">
                  {deleteStep === 1
                    ? "Account deletion is permanent and irreversible. All your transactions, categories, and budgets would be permanently erased."
                    : 'Type "DELETE" below to confirm you understand this action is permanent.'}
                </p>
              </div>
            </div>

            {deleteStep === 2 ? (
              <div className="mt-4">
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder='Type "DELETE" to confirm'
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-[#16253B] dark:text-white focus:border-[#E53935] focus:outline-none"
                />
              </div>
            ) : null}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setDeleteStep(0);
                  setDeleteConfirmText("");
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-[#16253B] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              {deleteStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setDeleteStep(2)}
                  className="rounded-xl bg-[#E53935] px-4 py-2 text-sm font-bold text-white hover:bg-[#C62828]"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={deleteConfirmText.trim().toUpperCase() !== "DELETE"}
                  onClick={handleDeleteFinalConfirm}
                  className="rounded-xl bg-[#E53935] px-4 py-2 text-sm font-bold text-white hover:bg-[#C62828] disabled:opacity-40"
                >
                  Confirm Delete
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
