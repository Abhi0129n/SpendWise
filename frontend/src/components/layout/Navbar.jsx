import { useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import InstallAppButton from "../common/InstallAppButton";

const ROUTE_TITLES = {
  "/dashboard": "Dashboard",
  "/transactions": "Transactions",
  "/budgets": "Budgets",
  "/insights": "AI Insights",
};

export default function Navbar({ onOpenSidebar }) {
  const { user } = useAuth();
  const location = useLocation();

  const pageTitle = ROUTE_TITLES[location.pathname] || "SpendWise";
  const initials = (user?.full_name || user?.email || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 sm:px-6 lg:px-8 backdrop-blur-xs">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h2 className="text-lg font-semibold tracking-tight text-slate-900">
          {pageTitle}
        </h2>
      </div>

      <div className="flex items-center gap-3">
        <InstallAppButton variant="header" className="lg:hidden" />
        <span className="hidden sm:inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
          {user?.currency || "INR"}
        </span>
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
            {initials}
          </div>
          <div className="hidden sm:block text-left leading-tight">
            <p className="text-sm font-semibold text-slate-900">
              {user?.full_name || "SpendWise User"}
            </p>
            <p className="text-xs text-slate-500">{user?.email || ""}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
