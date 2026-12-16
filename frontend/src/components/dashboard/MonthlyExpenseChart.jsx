import { TrendingDown, TrendingUp } from "lucide-react";
import {
  formatCurrency,
  formatSignedCurrency,
} from "../../utils/currencyFormatter";
import FlowBadge from "../common/FlowBadge";

function formatRatioAmount(value, currency = "INR") {
  const num = Math.abs(Number(value) || 0);
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return formatCurrency(num, {
    currency,
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
}

function formatSignedRatioAmount(value, direction, currency = "INR") {
  const num = Math.abs(Number(value) || 0);
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return formatSignedCurrency(num, direction, {
    currency,
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
}

export default function MonthlyExpenseChart({
  month,
  totalIncome = 0,
  totalExpense = 0,
  currency = "INR",
}) {
  const income = Math.max(0, Number(totalIncome) || 0);
  const expense = Math.max(0, Number(totalExpense) || 0);
  const combined = income + expense;
  const hasActivity = combined > 0;

  const incomeRatio = hasActivity ? (income / combined) * 100 : 0;
  const expenseRatio = hasActivity ? (expense / combined) * 100 : 0;

  const isOverspent = expense > income;
  const difference = Math.abs(income - expense);
  const savedPct =
    income > 0 && !isOverspent ? Math.round(((income - expense) / income) * 100) : 0;

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs flex flex-col justify-between">
      <div>
        <div className="mb-5 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#16253B] dark:text-white">
              Income vs. Expense Ratio
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Cash flow summary for {month || "selected month"}
            </p>
          </div>
        </div>

        {/* Rupee Labels Above Progress Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold">
          <div className="flex flex-wrap items-center gap-1.5 text-[#10B981]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            <span>Money In: {formatSignedRatioAmount(income, "income", currency)}</span>
            <FlowBadge type="income" />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[#ef4444]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
            <span>Money Out: {formatSignedRatioAmount(expense, "expense", currency)}</span>
            <FlowBadge type="expense" />
          </div>
        </div>

        {/* Proportional Side-by-Side Comparison Bar */}
        <div
          className="mt-3 h-5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800 flex p-0.5 gap-0.5"
          role="img"
          aria-label={`Money In ${incomeRatio.toFixed(0)}%, Money Out ${expenseRatio.toFixed(0)}%`}
        >
          {hasActivity ? (
            <>
              {incomeRatio > 0 ? (
                <div
                  className="h-full rounded-full bg-[#10b981] transition-all duration-500 ease-out"
                  style={{ width: `${incomeRatio}%` }}
                />
              ) : null}
              {expenseRatio > 0 ? (
                <div
                  className="h-full rounded-full bg-[#ef4444] transition-all duration-500 ease-out"
                  style={{ width: `${expenseRatio}%` }}
                />
              ) : null}
            </>
          ) : (
            <div className="h-full w-full rounded-full bg-slate-200 dark:bg-slate-700" />
          )}
        </div>

        {/* Ratio Share Sub-labels */}
        {hasActivity ? (
          <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-[#64748B] dark:text-slate-400">
            <span>{incomeRatio.toFixed(0)}% inflow</span>
            <span>{expenseRatio.toFixed(0)}% outflow</span>
          </div>
        ) : null}
      </div>

      {/* Status Pill Underneath */}
      <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
        {!hasActivity ? (
          <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
            No transactions recorded for this month
          </span>
        ) : isOverspent ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/40 px-3.5 py-1.5 text-xs font-bold text-red-700 dark:text-red-300">
            <TrendingDown className="h-3.5 w-3.5 shrink-0" />
            Overspent by {formatRatioAmount(difference, currency)}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <TrendingUp className="h-3.5 w-3.5 shrink-0" />
            Saved {formatRatioAmount(difference, currency)} ({savedPct}%)
          </span>
        )}
      </div>
    </div>
  );
}
