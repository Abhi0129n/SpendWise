import { NavLink, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  Grid2X2,
  LayoutDashboard,
  LogOut,
  PiggyBank,
  Settings,
  Sparkles,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import InstallAppButton from "../common/InstallAppButton";

const PRIMARY_NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/categories", label: "Categories", icon: Grid2X2 },
  { to: "/budgets", label: "Budget", icon: PiggyBank },
  { to: "/insights", label: "AI Insights", icon: Sparkles },
];

export default function Sidebar({ isOpen, onClose }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    onClose?.();
    navigate("/login", { replace: true });
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-4 py-5 transition-colors">
      <div>
        <div className="flex items-center justify-between px-2 pb-6">
          <div className="flex items-center gap-2.5">
            <div className="sw-gradient-header flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-[#202633] dark:text-slate-100">
                SpendWise
              </span>
              <span className="block text-[11px] font-medium text-[#8A93A2] dark:text-slate-400">
                Personal Finance
              </span>
            </div>
          </div>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close navigation menu"
              className="rounded-xl p-1.5 text-[#8A93A2] hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        <nav className="space-y-1.5" aria-label="Main navigation">
          {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => onClose?.()}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-[#2864F0] text-white shadow-sm shadow-[#2864F0]/25"
                    : "text-[#202633]/80 dark:text-slate-300 hover:bg-[#F5F7FA] dark:hover:bg-slate-800/70 hover:text-[#2864F0]"
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-4">
        <NavLink
          to="/settings"
          onClick={() => onClose?.()}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
              isActive
                ? "bg-[#2864F0] text-white shadow-sm shadow-[#2864F0]/25"
                : "text-[#202633]/80 dark:text-slate-300 hover:bg-[#F5F7FA] dark:hover:bg-slate-800/70 hover:text-[#2864F0]"
            }`
          }
        >
          <Settings className="h-4.5 w-4.5 shrink-0" />
          <span>Settings</span>
        </NavLink>

        <InstallAppButton variant="sidebar" onInstalled={onClose} />

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#F05A36] hover:bg-[#F05A36]/10 transition-colors"
        >
          <LogOut className="h-4.5 w-4.5 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[82vw] animate-sw-fade-up">
            {navContent}
          </aside>
        </div>
      ) : null}
    </>
  );
}
