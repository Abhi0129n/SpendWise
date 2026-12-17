import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
import ConfirmDialog from "../components/common/ConfirmDialog";
import BudgetAlertsCard from "../components/common/BudgetAlertsCard";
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
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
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
  const navigate = useNavigate();
  const location = useLocation();

  const [prefs, setPrefs] = useState(() =>
    loadPreferences(user?.currency || "INR")
  );
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState(user?.full_name || "");
  const [feedback, setFeedback] = useState("");
  const [backendNotice, setBackendNotice] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  // Two-step Delete Account Confirmation UI
  const [deleteStep, setDeleteStep] = useState(0);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteNotice, setDeleteNotice] = useState("");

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

      {/* Web Push Budget Alerts */}
      <BudgetAlertsCard />

      {/* App Preferences */}
      <section
        id="app-preferences"
        className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs"
      >
        <h2 className="text-base font-bold text-[#16253B] dark:text-white mb-2">
          App, Notification &amp; Privacy Settings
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

      {/* Currency & Financial Preferences */}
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
              <p className="text-sm font-semibold text-[#16253B] dark:text-white">
                Monthly Budget Target (₹)
              </p>
              <p className="text-xs text-[#64748B]">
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
