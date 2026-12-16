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
    <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3.5 py-2 text-xs shadow-lg">
      <p className="font-bold text-[#202633] dark:text-white">{item.label}</p>
      <p className="mt-0.5 font-medium text-[#8A93A2] dark:text-slate-300">
        {formatCurrency(item.amount)}
      </p>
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
    { label: "Income", amount: income, color: "#20B887" },
    { label: "Expense", amount: expense, color: "#F05A36" },
    { label: "Savings", amount: savings, color: "#2864F0" },
  ];

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs flex flex-col justify-between">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#202633] dark:text-white">
            Income vs Expenses
          </h3>
          <p className="text-xs text-[#8A93A2] dark:text-slate-400">
            Cash flow summary for {month || "selected month"}
          </p>
        </div>
      </div>

      {!hasActivity ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 text-center px-4">
          <p className="text-sm text-[#8A93A2] dark:text-slate-400">
            No income or expense activity recorded for this month.
          </p>
        </div>
      ) : (
        <div className="h-64 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#cbd5e1"
                strokeOpacity={0.45}
                vertical={false}
              />
              <XAxis
                dataKey="label"
                tick={{ fill: "#8A93A2", fontSize: 12, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val) => formatCompactCurrency(val)}
                tick={{ fill: "#8A93A2", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                width={62}
              />
              <Tooltip
                content={<CustomBarTooltip />}
                cursor={{ fill: "rgba(40, 100, 240, 0.06)" }}
              />
              <Bar dataKey="amount" radius={[10, 10, 4, 4]} maxBarSize={56}>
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
