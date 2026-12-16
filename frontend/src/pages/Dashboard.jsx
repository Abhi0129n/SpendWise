import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  ChevronRight,
} from "lucide-react";
import BudgetProgress from "../components/budgets/BudgetProgress";
import BrandLogo from "../components/common/BrandLogo";
import ErrorMessage from "../components/common/ErrorMessage";
import LoadingSpinner from "../components/common/LoadingSpinner";
import CategoryPieChart from "../components/dashboard/CategoryPieChart";
import MonthlyExpenseChart from "../components/dashboard/MonthlyExpenseChart";
import RecentTransactions from "../components/dashboard/RecentTransactions";
import { useAuth } from "../hooks/useAuth";
import { extractApiError } from "../services/api";
import { getBudgets } from "../services/budgetService";
import { getDashboardSummary } from "../services/dashboardService";
import { getCategories } from "../services/transactionService";
import { formatCurrency } from "../utils/currencyFormatter";
import { getCurrentMonthISO } from "../utils/dateFormatter";

function ContactlessIcon({ className = "h-6 w-6" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M8.5 14.5a4 4 0 0 0 0-5" />
      <path d="M11.5 16.5a7 7 0 0 0 0-9" />
      <path d="M14.5 18.5a10 10 0 0 0 0-13" />
    </svg>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [month, setMonth] = useState(() => getCurrentMonthISO());
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const cardholderName = user?.full_name || "SpendWise User";
  const userCurrency = user?.currency || "INR";

  const fetchDashboard = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [summaryData, budgetData, categoryData] = await Promise.all([
        getDashboardSummary(month),
        getBudgets().catch(() => []),
        getCategories().catch(() => []),
      ]);
      setSummary(summaryData);
      setBudgets(Array.isArray(budgetData) ? budgetData : []);
      setCategories(Array.isArray(categoryData) ? categoryData : []);
    } catch (err) {
      setError(
        extractApiError(err, "Unable to load dashboard summary right now.")
      );
      setSummary(null);
    } finally {
      setIsLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchDashboard();
    const handleRefresh = () => fetchDashboard();
    window.addEventListener("spendwise:transactions-updated", handleRefresh);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleRefresh);
    };
  }, [fetchDashboard]);

  const categoriesById = useMemo(() => {
    const map = {};
    for (const cat of categories) {
      map[cat.id] = cat;
    }
    return map;
  }, [categories]);

  const netBalance = Number(summary?.net_savings ?? 0);
  const totalIncome = Number(summary?.total_income ?? 0);
  const totalExpense = Number(summary?.total_expense ?? 0);

  return (
    <div className="space-y-5">
      {/* Physical Credit-Card / Smart Wallet Hero Balance Card */}
      <section className="sw-credit-card-gradient relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white shadow-xl border border-white/15">
        {/* Subtle card texture & ambient glow */}
        <div
          className="sw-card-texture pointer-events-none absolute inset-0 opacity-60"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-emerald-400/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-14 -bottom-14 h-40 w-40 rounded-full bg-emerald-500/15 blur-3xl"
          aria-hidden="true"
        />

        {/* Top Row: SpendWise Emblem (top-left) & Month Pill + NFC Icon (top-right) */}
        <div className="relative flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" className="ring-1 ring-white/25 shadow-sm" />
            <div className="leading-tight min-w-0">
              <span className="block truncate text-sm font-extrabold tracking-tight text-white">
                SpendWise
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-emerald-300/85">
                Smart Wallet
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label htmlFor="dashboard-month" className="sr-only">
              Select Month
            </label>
            <div className="relative flex items-center">
              <Calendar
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-emerald-300"
                aria-hidden="true"
              />
              <input
                id="dashboard-month"
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="rounded-full border border-white/20 bg-white/10 py-1 pl-7 pr-2.5 text-[11px] font-semibold text-white backdrop-blur-xs focus:outline-none focus:ring-2 focus:ring-emerald-400/70 [color-scheme:dark]"
              />
            </div>

            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-emerald-200/90">
              <ContactlessIcon className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Middle Row: NET BALANCE & Cardholder Name */}
        <div className="relative mt-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-200/80">
              NET BALANCE
            </p>
            <p className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              {summary
                ? formatCurrency(netBalance, { currency: userCurrency })
                : "—"}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-white/60">
              Cardholder
            </p>
            <p className="mt-0.5 text-sm font-semibold tracking-wide text-white/95">
              {cardholderName}
            </p>
          </div>
        </div>

        {/* Bottom Edge: Total Income & Total Expense */}
        <div className="relative mt-6 grid grid-cols-2 gap-4 border-t border-white/15 pt-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/75">
              <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300">
                <ArrowDownLeft className="h-3 w-3" />
              </span>
              <span>Total Income</span>
            </div>
            <p className="mt-1 text-base sm:text-lg font-bold text-emerald-300 truncate">
              {summary
                ? formatCurrency(totalIncome, { currency: userCurrency })
                : "—"}
            </p>
          </div>

          <div className="min-w-0 border-l border-white/15 pl-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/75">
              <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-rose-400/20 text-rose-300">
                <ArrowUpRight className="h-3 w-3" />
              </span>
              <span>Total Expense</span>
            </div>
            <p className="mt-1 text-base sm:text-lg font-bold text-rose-300 truncate">
              {summary
                ? formatCurrency(totalExpense, { currency: userCurrency })
                : "—"}
            </p>
          </div>
        </div>
      </section>

      <ErrorMessage message={error} onRetry={fetchDashboard} />

      {isLoading ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] py-12 shadow-xs">
          <LoadingSpinner label="Loading dashboard summary..." />
        </div>
      ) : summary ? (
        <>
          {/* Charts & Cash Flow Ratio */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <CategoryPieChart
              data={summary.category_breakdown ?? []}
              totalExpense={totalExpense}
            />
            <MonthlyExpenseChart
              month={month}
              totalIncome={totalIncome}
              totalExpense={totalExpense}
              currency={userCurrency}
            />
          </div>

          {/* Recent Transactions (latest 2) & Budget Overview */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <RecentTransactions
              transactions={summary.recent_transactions ?? []}
              categoriesById={categoriesById}
            />

            <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#16253B] dark:text-white">
                    Budget Overview
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Active category spending limits
                  </p>
                </div>
                <Link
                  to="/budgets"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#10B981]/12 px-3 py-1.5 text-xs font-bold text-[#059669] dark:text-[#34D399] hover:bg-[#10B981]/20 transition-colors"
                >
                  Manage
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {budgets.length === 0 ? (
                <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 text-center px-4">
                  <p className="text-sm text-[#64748B] dark:text-slate-400">
                    No active budgets yet. Create one in the Budget section.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {budgets.slice(0, 3).map((budget) => (
                    <BudgetProgress
                      key={budget.id}
                      budget={budget}
                      category={categoriesById[budget.category_id]}
                      compact
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : !error ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] p-10 text-center">
          <p className="text-sm font-medium text-[#64748B] dark:text-slate-400">
            No dashboard data available for {month}.
          </p>
        </div>
      ) : null}
    </div>
  );
}
