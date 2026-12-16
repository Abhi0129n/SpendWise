import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ChevronRight,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import BudgetProgress from "../components/budgets/BudgetProgress";
import ErrorMessage from "../components/common/ErrorMessage";
import LoadingSpinner from "../components/common/LoadingSpinner";
import CategoryPieChart from "../components/dashboard/CategoryPieChart";
import KPICard from "../components/dashboard/KPICard";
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
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function Dashboard() {
  const { user } = useAuth();
  const [month, setMonth] = useState(() => getCurrentMonthISO());
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const firstName = (user?.full_name || "there").split(" ")[0];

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

  return (
    <div className="space-y-5">
      {/* Blue Gradient Hero Header & Balance Card */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
              {getGreeting()}, {firstName}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">
              Financial Overview
            </h1>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <label htmlFor="dashboard-month" className="sr-only">
              Select Month
            </label>
            <input
              id="dashboard-month"
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="rounded-2xl border border-white/25 bg-white/15 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white backdrop-blur-xs focus:outline-none focus:ring-2 focus:ring-white/40 [color-scheme:dark]"
            />
          </div>
        </div>

        {summary ? (
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl bg-white/12 p-4 backdrop-blur-xs border border-white/15">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-white/80">
                <Wallet className="h-3.5 w-3.5" />
                <span>Net Balance ({month})</span>
              </div>
              <p className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight">
                {formatCurrency(summary.net_savings ?? 0)}
              </p>
            </div>

            <div className="sm:border-l sm:border-white/20 sm:pl-4">
              <p className="text-xs font-medium text-white/80">Total Income</p>
              <p className="mt-1 text-lg sm:text-xl font-bold text-[#9ef0d2]">
                +{formatCurrency(summary.total_income ?? 0)}
              </p>
            </div>

            <div className="sm:border-l sm:border-white/20 sm:pl-4">
              <p className="text-xs font-medium text-white/80">Total Expenses</p>
              <p className="mt-1 text-lg sm:text-xl font-bold text-[#ffd0c4]">
                -{formatCurrency(summary.total_expense ?? 0)}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      <ErrorMessage message={error} onRetry={fetchDashboard} />

      {isLoading ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] py-12 shadow-xs">
          <LoadingSpinner label="Loading dashboard summary..." />
        </div>
      ) : summary ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <KPICard
              title="Total Income"
              amount={summary.total_income ?? 0}
              subtitle={`Recorded for ${month}`}
              icon={TrendingUp}
              variant="income"
            />
            <KPICard
              title="Total Expense"
              amount={summary.total_expense ?? 0}
              subtitle={`Recorded for ${month}`}
              icon={TrendingDown}
              variant="expense"
            />
            <KPICard
              title="Net Savings"
              amount={summary.net_savings ?? 0}
              subtitle="Income minus expenses"
              icon={PiggyBank}
              variant="savings"
            />
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <CategoryPieChart
              data={summary.category_breakdown ?? []}
              totalExpense={summary.total_expense ?? 0}
            />
            <MonthlyExpenseChart
              month={month}
              totalIncome={summary.total_income ?? 0}
              totalExpense={summary.total_expense ?? 0}
              netSavings={summary.net_savings ?? 0}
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
                  <h3 className="text-base font-bold text-[#202633] dark:text-white">
                    Budget Overview
                  </h3>
                  <p className="text-xs text-[#8A93A2] dark:text-slate-400">
                    Active category spending limits
                  </p>
                </div>
                <Link
                  to="/budgets"
                  className="inline-flex items-center gap-1 rounded-xl bg-[#2864F0]/10 px-3 py-1.5 text-xs font-semibold text-[#2864F0] hover:bg-[#2864F0]/15 transition-colors"
                >
                  Manage
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {budgets.length === 0 ? (
                <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 text-center px-4">
                  <p className="text-sm text-[#8A93A2] dark:text-slate-400">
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
          <p className="text-sm font-medium text-[#8A93A2] dark:text-slate-400">
            No dashboard data available for {month}.
          </p>
        </div>
      ) : null}
    </div>
  );
}
