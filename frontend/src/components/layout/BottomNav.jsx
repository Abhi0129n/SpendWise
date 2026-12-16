import { NavLink } from "react-router-dom";
import {
  ArrowLeftRight,
  Grid2X2,
  LayoutDashboard,
  PiggyBank,
  Sparkles,
} from "lucide-react";

const BOTTOM_NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { to: "/categories", label: "Categories", icon: Grid2X2 },
  { to: "/budgets", label: "Budget", icon: PiggyBank },
  { to: "/insights", label: "AI Insights", icon: Sparkles },
];

export default function BottomNav() {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-[#131C31]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] lg:hidden shadow-[0_-4px_20px_-4px_rgba(32,38,51,0.08)]"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-1 py-1.5">
        {BOTTOM_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 px-1 text-[11px] font-semibold transition-all active:scale-95 ${
                isActive
                  ? "text-[#2864F0]"
                  : "text-[#8A93A2] dark:text-slate-400 hover:text-[#202633] dark:hover:text-slate-200"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-7 w-10 items-center justify-center rounded-full transition-colors ${
                    isActive ? "bg-[#2864F0]/12" : "bg-transparent"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={isActive ? 2.4 : 2} />
                </span>
                <span className="max-w-full truncate leading-none">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
