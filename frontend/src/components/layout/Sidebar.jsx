import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  Grid2X2,
  LayoutDashboard,
  LogOut,
  PiggyBank,
  Settings,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import BrandLogo from "../common/BrandLogo";
import ConfirmDialog from "../common/ConfirmDialog";
import InstallAppButton from "../common/InstallAppButton";

const PRIMARY_NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/categories", label: "Categories", icon: Grid2X2 },
  { to: "/budgets", label: "Budget", icon: PiggyBank },
  { to: "/insights", label: "AI Insights", icon: Sparkles },
];

export default function Sidebar() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const handleConfirmLogout = () => {
    setLogoutConfirmOpen(false);
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        <div className="flex h-full flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] px-4 py-5 transition-colors">
          <div>
            <div className="flex items-center gap-3 px-2 pb-6">
              <BrandLogo size="md" />
              <div>
                <span className="block text-base font-extrabold tracking-tight text-[#16253B] dark:text-slate-100">
                  SpendWise
                </span>
                <span className="block text-[11px] font-medium text-[#64748B] dark:text-slate-400">
                  Personal Finance
                </span>
              </div>
            </div>

            <nav className="space-y-1.5" aria-label="Main navigation">
              {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                      isActive
                        ? "bg-[#10B981] text-white shadow-sm shadow-[#10B981]/25"
                        : "text-[#16253B]/80 dark:text-slate-300 hover:bg-[#F5F7FA] dark:hover:bg-slate-800/70 hover:text-[#10B981]"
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
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-[#10B981] text-white shadow-sm shadow-[#10B981]/25"
                    : "text-[#16253B]/80 dark:text-slate-300 hover:bg-[#F5F7FA] dark:hover:bg-slate-800/70 hover:text-[#10B981]"
                }`
              }
            >
              <Settings className="h-4.5 w-4.5 shrink-0" />
              <span>Settings</span>
            </NavLink>

            <InstallAppButton variant="sidebar" />

            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#E53935] hover:bg-[#E53935]/10 transition-colors"
            >
              <LogOut className="h-4.5 w-4.5 shrink-0 text-[#E53935]" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        title="Confirm Logout"
        message="Are you sure you want to log out of SpendWise?"
        confirmLabel="Logout"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutConfirmOpen(false)}
      />
    </>
  );
}
