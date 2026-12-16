import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatCompactCurrency, formatCurrency } from "../../utils/currencyFormatter";
import { resolveCategoryMeta } from "../common/CategoryIcon";

const REFERENCE_PALETTE = [
  "#2864F0",
  "#20B887",
  "#F05A36",
  "#9847E8",
  "#F2B51D",
  "#16A34A",
  "#39BBD6",
  "#4B5563",
];

function CustomPieTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3.5 py-2 text-xs shadow-lg">
      <p className="font-bold text-[#202633] dark:text-white">
        {item.category_name}
      </p>
      <p className="mt-0.5 font-medium text-[#8A93A2] dark:text-slate-300">
        {formatCurrency(item.total)} ({Number(item.percentage ?? 0).toFixed(1)}%)
      </p>
    </div>
  );
}

export default function CategoryPieChart({ data = [], totalExpense }) {
  const chartData = Array.isArray(data)
    ? data
        .filter((item) => Number(item.total) > 0)
        .map((item, idx) => ({
          ...item,
          resolvedColor:
            item.color ||
            resolveCategoryMeta(item.category_name).color ||
            REFERENCE_PALETTE[idx % REFERENCE_PALETTE.length],
        }))
    : [];

  const computedTotal =
    totalExpense !== undefined && totalExpense !== null
      ? Number(totalExpense)
      : chartData.reduce((acc, item) => acc + Number(item.total || 0), 0);

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#202633] dark:text-white">
            Expense Breakdown
          </h3>
          <p className="text-xs text-[#8A93A2] dark:text-slate-400">
            Category-wise spending distribution
          </p>
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 text-center px-4">
          <p className="text-sm text-[#8A93A2] dark:text-slate-400">
            No category expense data available for this month.
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          {/* Circular Doughnut with Centered Total Amount */}
          <div className="relative h-64 sm:h-72 w-full max-w-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="total"
                  nameKey="category_name"
                  cx="50%"
                  cy="50%"
                  innerRadius="62%"
                  outerRadius="90%"
                  paddingAngle={3}
                  cornerRadius={8}
                  stroke="none"
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={entry.category_id ?? entry.category_name ?? index}
                      fill={entry.resolvedColor}
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTooltip />} />
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#8A93A2] dark:text-slate-400">
                Total Spent
              </span>
              <span className="mt-0.5 text-lg sm:text-xl font-extrabold tracking-tight text-[#202633] dark:text-white">
                {computedTotal >= 100000
                  ? formatCompactCurrency(computedTotal)
                  : formatCurrency(computedTotal, {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}
              </span>
            </div>
          </div>

          {/* Clean Legend Below the Chart */}
          <div className="mt-4 w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {chartData.map((entry, index) => (
              <div
                key={entry.category_id ?? entry.category_name ?? index}
                className="flex items-center justify-between gap-2 rounded-2xl bg-[#F5F7FA] dark:bg-slate-800/60 px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.resolvedColor }}
                  />
                  <span className="truncate font-semibold text-[#202633] dark:text-slate-200">
                    {entry.category_name}
                  </span>
                </div>
                <div className="shrink-0 text-right">
                  <span className="font-bold text-[#202633] dark:text-white">
                    {formatCurrency(entry.total, {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}
                  </span>
                  <span className="ml-1 text-[#8A93A2] dark:text-slate-400">
                    {Number(entry.percentage ?? 0).toFixed(0)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
