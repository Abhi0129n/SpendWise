import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatCurrency } from "../../utils/currencyFormatter";
import { formatDate } from "../../utils/dateFormatter";

export default function BudgetProgress({ budget, category }) {
  const percentageUsed = Number(budget.percentage_used ?? 0);
  const clampedWidth = Math.max(0, Math.min(percentageUsed, 100));

  const isExceeded = percentageUsed >= 100;
  const isWarning = percentageUsed >= 80 && percentageUsed < 100;

  let barColor = "bg-emerald-600";
  let badgeClass = "bg-emerald-50 text-emerald-700";
  let statusText = "On Track";

  if (isExceeded) {
    barColor = "bg-rose-600";
    badgeClass = "bg-rose-50 text-rose-700";
    statusText = "Over Budget";
  } else if (isWarning) {
    barColor = "bg-amber-500";
    badgeClass = "bg-amber-50 text-amber-800";
    statusText = "Warning";
  }

  const categoryName =
    budget.category_name ||
    budget.category?.name ||
    category?.name ||
    `Category #${budget.category_id}`;
  const categoryIcon = budget.category?.icon || category?.icon;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h4 className="text-base font-semibold text-slate-900">
            {categoryIcon ? `${categoryIcon} ` : ""}
            {categoryName}
          </h4>
          <p className="mt-0.5 text-xs text-slate-500 capitalize">
            {budget.period || "monthly"} budget · Started{" "}
            {formatDate(budget.start_date)}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass}`}
        >
          {isExceeded || isWarning ? (
            <AlertTriangle className="h-3.5 w-3.5" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" />
          )}
          {statusText} ({percentageUsed.toFixed(0)}%)
        </span>
      </div>

      <div className="mt-4">
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-valuenow={Math.round(percentageUsed)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
            style={{ width: `${clampedWidth}%` }}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <div>
          <p className="text-xs text-slate-500">Budget</p>
          <p className="mt-0.5 font-semibold text-slate-900">
            {formatCurrency(budget.amount)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Spent</p>
          <p className="mt-0.5 font-semibold text-rose-700">
            {formatCurrency(budget.spent_amount)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Remaining</p>
          <p
            className={`mt-0.5 font-semibold ${
              Number(budget.remaining_amount) < 0
                ? "text-rose-700"
                : "text-emerald-700"
            }`}
          >
            {formatCurrency(budget.remaining_amount)}
          </p>
        </div>
      </div>

      {budget.alert_threshold !== undefined && budget.alert_threshold !== null ? (
        <p className="mt-3 text-xs text-slate-400">
          Alert threshold: {Number(budget.alert_threshold)}%
        </p>
      ) : null}
    </div>
  );
}
