import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CreditCard,
  Globe,
  Lock,
  LogOut,
  Moon,
  Shield,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useTheme } from "../hooks/useTheme";
import { formatDate } from "../utils/dateFormatter";

const PREFS_KEY = "spendwise_user_preferences";

function loadPreferences(defaultCurrency = "INR") {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore parse/storage errors
  }
  return {
    currency: defaultCurrency,
    language: "English (India)",
    budgetAlerts: true,
    expenseReminders: true,
    analyticsPrivacy: true,
    monthlyBudgetGoal: "25000",
  };
}

function ToggleRow({ icon: Icon, label, description, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="flex items-start gap-3 min-w-0">
        {Icon ? (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#2864F0]">
            <Icon className="h-4 w-4" />
          </div>
        ) : null}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#202633] dark:text-white">
            {label}
          </p>
          {description ? (
            <p className="text-xs text-[#8A93A2] dark:text-slate-400">
              {description}
            </p>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
          checked ? "bg-[#2864F0]" : "bg-slate-300 dark:bg-slate-700"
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
  const navigate = useNavigate();

  const [prefs, setPrefs] = useState(() =>
    loadPreferences(user?.currency || "INR")
  );
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(user?.full_name || "");
  const [feedback, setFeedback] = useState("");
  const [backendNotice, setBackendNotice] = useState("");

  // Password UI state (honest backend-pending notice)
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Two-step Delete Account Confirmation UI
  const [deleteStep, setDeleteStep] = useState(0); // 0 = closed, 1 = warning, 2 = final confirmation
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteNotice, setDeleteNotice] = useState("");

  const initials = (user?.full_name || user?.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const updatePref = (key, value) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    setFeedback("Preferences saved locally.");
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

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Blue Gradient Profile Header */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-xl font-extrabold text-[#2864F0] shadow-sm">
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
            className="self-start sm:self-auto rounded-2xl bg-white/15 hover:bg-white/25 px-4 py-2 text-xs font-bold text-white border border-white/20 transition-colors"
          >
            {editingProfile ? "Close Editor" : "Edit Profile"}
          </button>
        </div>
      </section>

      {feedback ? (
        <div className="flex items-center gap-2 rounded-2xl border border-[#20B887]/30 bg-[#20B887]/10 px-4 py-3 text-sm font-semibold text-[#13855f] dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#20B887]" />
          <span>{feedback}</span>
        </div>
      ) : null}

      {backendNotice ? (
        <div className="rounded-2xl border border-[#2864F0]/30 bg-[#2864F0]/10 px-4 py-3 text-xs sm:text-sm text-[#2864F0] dark:text-blue-300">
          {backendNotice}
        </div>
      ) : null}

      {/* Profile / Account Info */}
      {editingProfile ? (
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs">
          <h2 className="text-base font-bold text-[#202633] dark:text-white mb-3">
            Edit Personal Information
          </h2>
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5">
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
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  disabled
                  value={user?.email || ""}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/50 px-3.5 py-2.5 text-sm text-[#8A93A2]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-2xl bg-[#2864F0] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#3978F6]"
            >
              Save Profile
            </button>
          </form>
        </section>
      ) : null}

      {/* App Preferences */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs">
        <h2 className="text-base font-bold text-[#202633] dark:text-white mb-2">
          App Preferences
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
            icon={Bell}
            label="Budget & Spending Notifications"
            description="Show visual alerts when categories reach your threshold"
            checked={prefs.budgetAlerts}
            onChange={(val) => updatePref("budgetAlerts", val)}
          />
          <ToggleRow
            icon={Shield}
            label="Privacy Mode"
            description="Keep personal financial summaries local to your active session"
            checked={prefs.analyticsPrivacy}
            onChange={(val) => updatePref("analyticsPrivacy", val)}
          />

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#2864F0]">
                <Globe className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#202633] dark:text-white">
                  Language
                </p>
                <p className="text-xs text-[#8A93A2]">Display language</p>
              </div>
            </div>
            <select
              value={prefs.language}
              onChange={(e) => updatePref("language", e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-2 text-sm font-medium"
            >
              <option>English (India)</option>
              <option>English (US)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Financial Preferences */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs">
        <h2 className="text-base font-bold text-[#202633] dark:text-white mb-2">
          Financial Preferences
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#20B887]">
                <CreditCard className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[#202633] dark:text-white">
                  Default Currency
                </p>
                <p className="text-xs text-[#8A93A2]">
                  Used for formatting balances and budgets
                </p>
              </div>
            </div>
            <select
              value={prefs.currency}
              onChange={(e) => updatePref("currency", e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3">
            <div>
              <p className="text-sm font-semibold text-[#202633] dark:text-white">
                Monthly Budget Target (₹)
              </p>
              <p className="text-xs text-[#8A93A2]">
                Personal reference goal for monthly spending
              </p>
            </div>
            <input
              type="number"
              min="0"
              value={prefs.monthlyBudgetGoal}
              onChange={(e) => updatePref("monthlyBudgetGoal", e.target.value)}
              className="w-full sm:w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
            />
          </div>

          <ToggleRow
            icon={Bell}
            label="Expense Reminders"
            description="Daily reminder preference to log cash & UPI transactions"
            checked={prefs.expenseReminders}
            onChange={(val) => updatePref("expenseReminders", val)}
          />
        </div>
      </section>

      {/* Account & Security */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2864F0]/12 text-[#2864F0]">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#202633] dark:text-white">
                Account &amp; Security
              </h2>
              <p className="text-xs text-[#8A93A2]">
                Authenticated via active JWT Bearer session
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#20B887]/12 px-2.5 py-1 text-xs font-bold text-[#20B887]">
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
            className="rounded-xl bg-[#2864F0] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#3978F6] transition-colors"
          >
            Update Password
          </button>
        </form>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-bold text-[#202633] dark:text-white hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors"
          >
            <LogOut className="h-4 w-4 text-[#F05A36]" />
            Logout of SpendWise
          </button>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="rounded-3xl border border-[#F05A36]/35 bg-[#F05A36]/5 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#F05A36]">Danger Zone</h2>
            <p className="mt-0.5 text-xs text-[#8A93A2] dark:text-slate-400">
              Permanently delete your SpendWise account and associated data.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteNotice("");
              setDeleteStep(1);
            }}
            className="inline-flex items-center justify-center gap-2 self-start sm:self-auto rounded-2xl bg-[#F05A36] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#d94a28] active:scale-95 transition-all"
          >
            <Trash2 className="h-4 w-4" />
            Delete Account
          </button>
        </div>

        {deleteNotice ? (
          <p className="mt-3 rounded-xl bg-white dark:bg-[#131C31] px-3.5 py-2.5 text-xs font-medium text-[#202633] dark:text-slate-200 border border-[#F05A36]/30">
            {deleteNotice}
          </p>
        ) : null}
      </section>

      {/* Two-step Delete Account Confirmation Modal */}
      {deleteStep > 0 ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 shadow-2xl animate-sw-fade-up">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F05A36]/15 text-[#F05A36]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#202633] dark:text-white">
                  {deleteStep === 1
                    ? "Delete Account Permanently?"
                    : "Final Confirmation Required"}
                </h3>
                <p className="mt-1.5 text-sm text-[#8A93A2] dark:text-slate-400 leading-relaxed">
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
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-[#202633] dark:text-white focus:border-[#F05A36] focus:outline-none"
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
                className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-[#202633] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              {deleteStep === 1 ? (
                <button
                  type="button"
                  onClick={() => setDeleteStep(2)}
                  className="rounded-xl bg-[#F05A36] px-4 py-2 text-sm font-bold text-white hover:bg-[#d94a28]"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={deleteConfirmText.trim().toUpperCase() !== "DELETE"}
                  onClick={handleDeleteFinalConfirm}
                  className="rounded-xl bg-[#F05A36] px-4 py-2 text-sm font-bold text-white hover:bg-[#d94a28] disabled:opacity-40"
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
