import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { formatCurrency } from "../../utils/currencyFormatter";

const FALLBACK_COLORS = [
  "#0f172a",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#6366f1",
  "#14b8a6",
  "#ec4899",
];

function CustomPieTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{item.category_name}</p>
      <p className="mt-0.5 text-slate-600">
        {formatCurrency(item.total)} ({Number(item.percentage ?? 0).toFixed(1)}%)
      </p>
    </div>
  );
}

export default function CategoryPieChart({ data = [] }) {
  const chartData = Array.isArray(data)
    ? data.filter((item) => Number(item.total) > 0)
    : [];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-900">
          Expenses by Category
        </h3>
        <p className="text-xs text-slate-500">
          Distribution across spending categories
        </p>
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center px-4">
          <p className="text-sm text-slate-500">
            No category expense data available for this month.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="total"
                  nameKey="category_name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={entry.category_id ?? entry.category_name ?? index}
                      fill={
                        entry.color ||
                        FALLBACK_COLORS[index % FALLBACK_COLORS.length]
                      }
                    />
                  ))}
                </Pie>
                <Tooltip content={<CustomPieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {chartData.map((entry, index) => {
              const swatchColor =
                entry.color || FALLBACK_COLORS[index % FALLBACK_COLORS.length];
              return (
                <li
                  key={entry.category_id ?? entry.category_name ?? index}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: swatchColor }}
                    />
                    <span className="truncate font-medium text-slate-700">
                      {entry.category_name}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(entry.total, {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 0,
                      })}
                    </span>
                    <span className="ml-1.5 text-xs text-slate-500">
                      ({Number(entry.percentage ?? 0).toFixed(0)}%)
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
