import { useEffect, useState } from "react";
import {
  Activity,
  AlertOctagon,
  BarChart3,
  Check,
  Lightbulb,
  PiggyBank,
  Sparkles,
  Tags,
  TrendingUp,
} from "lucide-react";
import CategoryPieChart from "../components/dashboard/CategoryPieChart";
import { getBudgets } from "../services/budgetService";
import { getDashboardSummary } from "../services/dashboardService";
import { formatCurrency } from "../utils/currencyFormatter";
import { getCurrentMonthISO } from "../utils/dateFormatter";

function ComingSoonBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#F2B51D]/40 bg-[#F2B51D]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#9c7006] dark:text-amber-300">
      <Sparkles className="h-3 w-3" />
      Coming Soon
    </span>
  );
}

export default function Insights() {
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);

  useEffect(() => {
    let active = true;
    const loadContext = async () => {
      try {
        const [summaryData, budgetData] = await Promise.all([
          getDashboardSummary(getCurrentMonthISO()).catch(() => null),
          getBudgets().catch(() => []),
        ]);
        if (!active) return;
        setSummary(summaryData);
        setBudgets(Array.isArray(budgetData) ? budgetData : []);
      } catch {
        // Keep AI Insights page resilient even if summary calls fail
      }
    };
    loadContext();
    return () => {
      active = false;
    };
  }, []);

  const totalIncome = Number(summary?.total_income ?? 0);
  const totalExpense = Number(summary?.total_expense ?? 0);
  const savingsRate =
    totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : null;
  const warningBudgets = budgets.filter(
    (b) => Number(b.percentage_used ?? 0) >= Number(b.alert_threshold ?? 80)
  );

  return (
    <div className="space-y-5">
      {/* Blue Gradient Header */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              <span>SpendWise AI Assistant</span>
            </div>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
              AI Financial Insights
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-white/85">
              Smart spending analysis, anomaly detection, and forecasting
            </p>
          </div>
          <ComingSoonBadge />
        </div>

        {/* Monthly Financial Health Summary */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl bg-white/12 p-4 backdrop-blur-xs border border-white/15">
          <div>
            <p className="text-xs text-white/80">Monthly Savings Rate</p>
            <p className="mt-1 text-xl font-extrabold">
              {savingsRate !== null ? `${savingsRate.toFixed(1)}%` : "—"}
            </p>
          </div>
          <div className="sm:border-l sm:border-white/20 sm:pl-4">
            <p className="text-xs text-white/80">Budgets Near / Over Limit</p>
            <p className="mt-1 text-xl font-extrabold">
              {warningBudgets.length}
            </p>
          </div>
          <div className="sm:border-l sm:border-white/20 sm:pl-4">
            <p className="text-xs text-white/80">Current Month Spend</p>
            <p className="mt-1 text-xl font-extrabold">
              {summary ? formatCurrency(totalExpense) : "—"}
            </p>
          </div>
        </div>
      </section>

      {/* Live Category Insights Chart + Smart Recommendations Card */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <CategoryPieChart
          data={summary?.category_breakdown ?? []}
          totalExpense={summary?.total_expense ?? 0}
        />

        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#10B981]/15 text-[#10B981]">
                  <Lightbulb className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#16253B] dark:text-white">
                    Smart Recommendations &amp; Savings Tips
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Personalized action items from ML clustering
                  </p>
                </div>
              </div>
              <ComingSoonBadge />
            </div>

            <div className="mt-5 space-y-3">
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 p-4 flex items-center gap-3">
                <PiggyBank className="h-5 w-5 text-[#10B981] shrink-0" />
                <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
                  Personalized savings suggestions will appear here once the ML
                  recommendation engine is connected.
                </p>
              </div>

              {warningBudgets.length > 0 ? (
                <div className="rounded-2xl border border-[#F2B51D]/30 bg-[#F2B51D]/10 p-4 text-xs sm:text-sm text-[#16253B] dark:text-amber-200">
                  <strong>Budget Alert:</strong> {warningBudgets.length}{" "}
                  {warningBudgets.length === 1 ? "category has" : "categories have"}{" "}
                  reached your configured alert threshold this month.
                </div>
              ) : null}
            </div>
          </div>

          <p className="mt-4 text-xs text-[#64748B]">
            No synthetic ML recommendations are generated locally.
          </p>
        </section>
      </div>

      {/* ML Modules Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Auto-Categorisation */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#10B981]/12 text-[#10B981]">
                  <Tags className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#16253B] dark:text-white">
                    Automatic Expense Categorisation
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    ML prediction with confidence score &amp; feedback
                  </p>
                </div>
              </div>
              <ComingSoonBadge />
            </div>

            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#64748B]">Predicted Category</span>
                <span className="font-semibold text-[#16253B] dark:text-slate-200">
                  Awaiting ML service
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#64748B]">Confidence Score</span>
                <span className="font-semibold text-[#16253B] dark:text-slate-200">
                  —
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            <p className="text-xs text-[#64748B]">
              Feedback improves future categorisation accuracy.
            </p>
            <button
              type="button"
              disabled
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#64748B] cursor-not-allowed"
            >
              <Check className="h-3.5 w-3.5" />
              Correct Category
            </button>
          </div>
        </section>

        {/* Anomaly Detection */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E53935]/12 text-[#E53935]">
                  <AlertOctagon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#16253B] dark:text-white">
                    Unusual Spending Alerts
                  </h3>
                  <p className="text-xs text-[#64748B] dark:text-slate-400">
                    Anomaly detection with reason codes
                  </p>
                </div>
              </div>
              <ComingSoonBadge />
            </div>

            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 p-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#64748B]">Detected Alerts</span>
                <span className="font-semibold text-[#16253B] dark:text-slate-200">
                  No alerts yet
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#64748B]">Anomaly Reason Codes</span>
                <span className="font-semibold text-[#16253B] dark:text-slate-200">
                  —
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            <p className="text-xs text-[#64748B]">
              Highlights unusual amount or category spikes.
            </p>
            <button
              type="button"
              disabled
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-[#64748B] cursor-not-allowed"
            >
              Dismiss Alert
            </button>
          </div>
        </section>

        {/* Next-Month Expenditure Forecast */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 sm:p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#10B981]/12 text-[#10B981]">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#16253B] dark:text-white">
                  Next-Month Expenditure Forecast
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Time-series projection &amp; confidence interval
                </p>
              </div>
            </div>
            <ComingSoonBadge />
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 p-4">
              <p className="text-xs font-medium text-[#64748B]">
                Projected Next-Month Spend
              </p>
              <p className="mt-1.5 text-lg font-bold text-[#64748B]">—</p>
            </div>
            <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 p-4">
              <p className="text-xs font-medium text-[#64748B]">
                Forecast Confidence Range
              </p>
              <p className="mt-1.5 text-lg font-bold text-[#64748B]">—</p>
            </div>
          </div>
        </section>

        {/* SHAP Feature-Impact Visualisation */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 sm:p-6 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#9847E8]/12 text-[#9847E8]">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#16253B] dark:text-white">
                  SHAP Feature-Impact Visualisation
                </h3>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Transparent factor attribution for ML predictions
                </p>
              </div>
            </div>
            <ComingSoonBadge />
          </div>

          <div className="mt-5 flex h-36 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 px-4 text-center">
            <Activity className="h-7 w-7 text-[#64748B]/50 mb-2" />
            <p className="text-sm font-semibold text-[#16253B] dark:text-slate-200">
              SHAP feature-impact chart will appear here
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Pending live SHAP explainability API integration.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
