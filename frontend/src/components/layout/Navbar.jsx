import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertTriangle, Bell } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { getBudgets } from "../../services/budgetService";
import BrandLogo from "../common/BrandLogo";
import InstallAppButton from "../common/InstallAppButton";
import ProfileMenuSheet from "./ProfileMenuSheet";

const ROUTE_TITLES = {
  "/dashboard": "Dashboard",
  "/transactions": "Transactions",
  "/categories": "Categories",
  "/budgets": "Budget",
  "/insights": "AI Insights",
  "/settings": "Profile & Settings",
};

export default function Navbar() {
  const { user } = useAuth();
  const location = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [alerts, setAlerts] = useState([]);
  const popoverRef = useRef(null);

  const pageTitle = ROUTE_TITLES[location.pathname] || "SpendWise";
  const initials = (user?.full_name || user?.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  useEffect(() => {
    let active = true;
    const loadAlerts = async () => {
      try {
        const budgets = await getBudgets();
        if (!active || !Array.isArray(budgets)) return;
        const warnings = budgets.filter(
          (b) => Number(b.percentage_used ?? 0) >= Number(b.alert_threshold ?? 80)
        );
        setAlerts(warnings);
      } catch {
        // Keep silent if budgets fail to load in navbar
      }
    };
    loadAlerts();
    const handleRefresh = () => loadAlerts();
    window.addEventListener("spendwise:transactions-updated", handleRefresh);
    return () => {
      active = false;
      window.removeEventListener("spendwise:transactions-updated", handleRefresh);
    };
  }, []);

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

          {/* Notification Bell */}
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Budget notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/12 hover:bg-white/22 active:scale-95 transition-all"
            >
              <Bell className="h-4.5 w-4.5 text-white" />
              {alerts.length > 0 ? (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#10B981] ring-2 ring-[#0F172A]" />
              ) : null}
            </button>

            {notifOpen ? (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] p-4 text-[#16253B] dark:text-slate-100 shadow-xl animate-sw-fade-up z-50">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-sm font-bold">Notifications</h3>
                  <span className="text-[11px] font-bold text-[#10B981]">
                    {alerts.length} {alerts.length === 1 ? "alert" : "alerts"}
                  </span>
                </div>

                {alerts.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#64748B]">
                    All budgets are within your alert thresholds.
                  </p>
                ) : (
                  <ul className="mt-2.5 space-y-2 max-h-60 overflow-y-auto">
                    {alerts.map((budget) => (
                      <li
                        key={budget.id}
                        className="flex items-start gap-2.5 rounded-xl bg-[#F5F7FA] dark:bg-slate-800/70 p-2.5 text-xs"
                      >
                        <AlertTriangle
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            Number(budget.percentage_used) >= 100
                              ? "text-[#E53935]"
                              : "text-[#F2B51D]"
                          }`}
                        />
                        <div>
                          <p className="font-semibold">
                            {budget.category_name || `Category #${budget.category_id}`}
                          </p>
                          <p className="text-[#64748B] dark:text-slate-400">
                            {Number(budget.percentage_used).toFixed(0)}% of budget used
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <Link
                  to="/budgets"
                  onClick={() => setNotifOpen(false)}
                  className="mt-3 block text-center text-xs font-bold text-[#10B981] hover:underline"
                >
                  Manage Budgets
                </Link>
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
