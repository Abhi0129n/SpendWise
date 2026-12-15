import { useCallback, useEffect, useState } from "react";
import { PiggyBank, TrendingDown, TrendingUp } from "lucide-react";
import ErrorMessage from "../components/common/ErrorMessage";
import LoadingSpinner from "../components/common/LoadingSpinner";
import CategoryPieChart from "../components/dashboard/CategoryPieChart";
import KPICard from "../components/dashboard/KPICard";
import MonthlyExpenseChart from "../components/dashboard/MonthlyExpenseChart";
import RecentTransactions from "../components/dashboard/RecentTransactions";
import { extractApiError } from "../services/api";
import { getDashboardSummary } from "../services/dashboardService";
import { getCurrentMonthISO } from "../utils/dateFormatter";

export default function Dashboard() {
  const [month, setMonth] = useState(() => getCurrentMonthISO());
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSummary = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data = await getDashboardSummary(month);
      setSummary(data);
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
    fetchSummary();
  }, [fetchSummary]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Financial Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your monthly income, expenses, and net savings at a glance.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <label
            htmlFor="dashboard-month"
            className="text-sm font-medium text-slate-600"
          >
            Month
          </label>
          <input
            id="dashboard-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 shadow-xs focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
          />
        </div>
      </div>

      <ErrorMessage message={error} onRetry={fetchSummary} />

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-12 shadow-xs">
          <LoadingSpinner label="Loading dashboard summary..." />
        </div>
      ) : summary ? (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <CategoryPieChart data={summary.category_breakdown ?? []} />
            <MonthlyExpenseChart
              month={month}
              totalIncome={summary.total_income ?? 0}
              totalExpense={summary.total_expense ?? 0}
              netSavings={summary.net_savings ?? 0}
            />
          </div>

          <RecentTransactions transactions={summary.recent_transactions ?? []} />
        </>
      ) : !error ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-600">
            No dashboard data available for {month}.
          </p>
        </div>
      ) : null}
    </div>
  );
}
