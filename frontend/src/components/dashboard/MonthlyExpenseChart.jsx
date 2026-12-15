import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatCompactCurrency,
  formatCurrency,
} from "../../utils/currencyFormatter";

function CustomBarTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold text-slate-900">{item.label}</p>
      <p className="mt-0.5 text-slate-700">{formatCurrency(item.amount)}</p>
    </div>
  );
}

export default function MonthlyExpenseChart({
  month,
  totalIncome = 0,
  totalExpense = 0,
  netSavings = 0,
}) {
  const income = Number(totalIncome) || 0;
  const expense = Number(totalExpense) || 0;
  const savings = Number(netSavings) || 0;
  const hasActivity = income > 0 || expense > 0 || savings !== 0;

  const chartData = [
    { label: "Income", amount: income, color: "#10b981" },
    { label: "Expense", amount: expense, color: "#ef4444" },
    { label: "Net Savings", amount: savings, color: "#0f172a" },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Monthly Income vs Expense
          </h3>
          <p className="text-xs text-slate-500">
            Cash flow summary for {month || "selected month"}
          </p>
        </div>
      </div>

      {!hasActivity ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center px-4">
          <p className="text-sm text-slate-500">
            No income or expense activity recorded for this month.
          </p>
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: "#475569", fontSize: 12 }}
                axisLine={{ stroke: "#cbd5e1" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val) => formatCompactCurrency(val)}
                tick={{ fill: "#475569", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip content={<CustomBarTooltip />} cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={64}>
                {chartData.map((entry) => (
                  <Cell key={entry.label} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
