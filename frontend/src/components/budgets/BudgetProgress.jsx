import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatCurrency } from "../../utils/currencyFormatter";
import { formatDate } from "../../utils/dateFormatter";
import CategoryIcon from "../common/CategoryIcon";

export default function BudgetProgress({ budget, category, compact = false }) {
  const percentageUsed = Number(budget.percentage_used ?? 0);
  const clampedWidth = Math.max(0, Math.min(percentageUsed, 100));

  const isExceeded = percentageUsed >= 100;
  const isWarning = percentageUsed >= 80 && percentageUsed < 100;

  let barColor = "#10B981";
  let badgeClass = "bg-[#10B981]/12 text-[#059669] dark:text-emerald-300";
  let statusText = "On Track";

  if (isExceeded) {
    barColor = "#E53935";
    badgeClass = "bg-[#E53935]/12 text-[#E53935]";
    statusText = "Over Budget";
  } else if (isWarning) {
    barColor = "#F2B51D";
    badgeClass = "bg-[#F2B51D]/15 text-[#b58308] dark:text-amber-300";
    statusText = "Warning";
  }

  const categoryName =
    budget.category_name ||
    budget.category?.name ||
    category?.name ||
    `Category #${budget.category_id}`;
  const categoryColor = budget.category?.color || category?.color;

  return (
    <div
      className={`rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] shadow-xs transition-all ${
        compact ? "p-3.5" : "p-5"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <CategoryIcon
            name={categoryName}
            color={categoryColor}
            size={compact ? "sm" : "md"}
          />
          <div className="min-w-0">
            <h4 className="truncate text-sm sm:text-base font-bold text-[#202633] dark:text-white">
              {categoryName}
            </h4>
            <p className="text-xs text-[#8A93A2] dark:text-slate-400 capitalize">
              {budget.period || "monthly"} · {formatDate(budget.start_date)}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${badgeClass}`}
        >
          {isExceeded || isWarning ? (
            <AlertTriangle className="h-3.5 w-3.5" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" />
          )}
          {statusText} ({percentageUsed.toFixed(0)}%)
        </span>
      </div>

      <div className="mt-3.5">
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-[#F5F7FA] dark:bg-slate-800"
          role="progressbar"
          aria-valuenow={Math.round(percentageUsed)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${clampedWidth}%`, backgroundColor: barColor }}
          />
        </div>
      </div>

      <div className="mt-3.5 grid grid-cols-3 gap-2 text-xs sm:text-sm">
        <div className="min-w-0">
          <p className="text-[11px] text-[#8A93A2]">Allocated</p>
          <p className="mt-0.5 font-bold text-[#202633] dark:text-white truncate">
            {formatCurrency(budget.amount, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] text-[#64748B]">Spent</p>
          <p className="mt-0.5 font-bold text-[#E53935] truncate">
            {formatCurrency(budget.spent_amount, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] text-[#64748B]">Remaining</p>
          <p
            className={`mt-0.5 font-bold truncate ${
              Number(budget.remaining_amount) < 0
                ? "text-[#E53935]"
                : "text-[#10B981]"
            }`}
          >
            {formatCurrency(budget.remaining_amount, {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })}
          </p>
        </div>
      </div>

      {!compact &&
      budget.alert_threshold !== undefined &&
      budget.alert_threshold !== null ? (
        <p className="mt-3 text-xs text-[#8A93A2]">
          Alert threshold: {Number(budget.alert_threshold)}%
        </p>
      ) : null}
    </div>
  );
}
