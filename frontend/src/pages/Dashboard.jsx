import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Sparkles,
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

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function formatMonthLabel(monthStr) {
  if (!monthStr) return "";
  const [y, m] = monthStr.split("-");
  const dateObj = new Date(Number(y), Number(m) - 1, 1);
  if (Number.isNaN(dateObj.getTime())) return monthStr;
  return dateObj.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
}

export default function Dashboard() {
  const { user } = useAuth();
  const [month, setMonth] = useState(() => getCurrentMonthISO());
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const firstName = (user?.full_name || "User").split(" ")[0];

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
      {/* Unified Single Credit-Card-Style Financial Summary */}
      <section className="sw-credit-card-gradient relative overflow-hidden rounded-3xl p-5 sm:p-7 text-white shadow-xl border border-white/10">
        {/* Decorative subtle card highlights */}
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#10B981]/20 blur-2xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-12 -bottom-12 h-36 w-36 rounded-full bg-white/10 blur-2xl"
          aria-hidden="true"
        />

        {/* Card Header: Greeting, User, Period */}
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" className="ring-1 ring-white/20" />
            <div className="min-w-0">
              <h1 className="truncate text-lg sm:text-xl font-extrabold tracking-tight">
                {getGreeting()}, {firstName}!
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-white/75">
                <Sparkles className="h-3.5 w-3.5 text-[#34D399]" />
                <span>{formatMonthLabel(month)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="dashboard-month" className="sr-only">
              Select Month
            </label>
            <input
              id="dashboard-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-xs focus:outline-none focus:ring-2 focus:ring-[#10B981] [color-scheme:dark]"
            />
          </div>
        </div>

        {/* Card Middle: Net Balance */}
        <div className="relative mt-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/70">
            Net Balance
          </p>
          <p className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight">
            {summary ? formatCurrency(netBalance) : "—"}
          </p>
        </div>

        {/* Card Bottom Split: Total Income & Total Expense */}
        <div className="relative mt-6 grid grid-cols-2 gap-4 border-t border-white/15 pt-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium text-white/80">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#10B981]/25 text-[#34D399]">
                <ArrowDownLeft className="h-3.5 w-3.5" />
              </span>
              <span>Total Income</span>
            </div>
            <p className="mt-1 text-base sm:text-xl font-bold text-[#34D399] truncate">
              {summary ? formatCurrency(totalIncome) : "—"}
            </p>
          </div>

          <div className="min-w-0 border-l border-white/15 pl-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-white/80">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E53935]/30 text-[#FF8A80]">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
              <span>Total Expense</span>
            </div>
            <p className="mt-1 text-base sm:text-xl font-bold text-[#FF8A80] truncate">
              {summary ? formatCurrency(totalExpense) : "—"}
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
          {/* Charts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <CategoryPieChart
              data={summary.category_breakdown ?? []}
              totalExpense={totalExpense}
            />
            <MonthlyExpenseChart
              month={month}
              totalIncome={totalIncome}
              totalExpense={totalExpense}
              netSavings={netBalance}
            />
          </div>

          {/* Recent Transactions & Budget Overview */}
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
