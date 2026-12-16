import { useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { CATEGORY_COLOR_PALETTE } from "../../theme/colors";
import {
  formatCompactCurrency,
  formatSignedCurrency,
} from "../../utils/currencyFormatter";
import { resolveCategoryMeta } from "../common/CategoryIcon";
import FlowBadge from "../common/FlowBadge";

function formatOutflow(amount, { withDecimals = false } = {}) {
  return formatSignedCurrency(amount, "expense", {
    minimumFractionDigits: 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  });
}

function CustomPieTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#131C31]/95 px-3 py-1.5 text-xs shadow-lg backdrop-blur-xs">
      <div className="flex items-center gap-1.5">
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: item.resolvedColor }}
        />
        <span className="font-bold text-[#16253B] dark:text-white">
          {item.category_name}
        </span>
      </div>
      <p className="mt-0.5 font-semibold text-[#E53935]">
        {formatOutflow(item.numericTotal, { withDecimals: true })} (
        {item.numericPercentage.toFixed(1)}%)
      </p>
    </div>
  );
}

export default function CategoryPieChart({ data = [], totalExpense }) {
  const [activeIndex, setActiveIndex] = useState(null);

  // FastAPI serializes Decimal fields as strings ("250.00"), so coerce explicitly
  // to JS numbers; otherwise Recharts Pie cannot compute segment angles.
  const chartData = Array.isArray(data)
    ? data
        .map((item, idx) => {
          const numericTotal = Number(item?.total ?? 0);
          const numericPercentage = Number(item?.percentage ?? 0);
          return {
            ...item,
            numericTotal: Number.isFinite(numericTotal) ? numericTotal : 0,
            numericPercentage: Number.isFinite(numericPercentage)
              ? numericPercentage
              : 0,
            resolvedColor:
              item?.color ||
              resolveCategoryMeta(item?.category_name).color ||
              CATEGORY_COLOR_PALETTE[idx % CATEGORY_COLOR_PALETTE.length],
          };
        })
        .filter((item) => item.numericTotal > 0)
    : [];

  const computedTotal =
    totalExpense !== undefined && totalExpense !== null
      ? Number(totalExpense) || 0
      : chartData.reduce((acc, item) => acc + item.numericTotal, 0);

  const activeItem =
    activeIndex !== null && chartData[activeIndex] ? chartData[activeIndex] : null;

  const formatCenterOutflow = (amount) =>
    amount >= 100000
      ? `-${formatCompactCurrency(amount)}`
      : formatOutflow(amount);

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#16253B] dark:text-white">
            Expense Breakdown
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Category-wise spending distribution
          </p>
        </div>
        {chartData.length > 0 ? <FlowBadge type="expense" /> : null}
      </div>

      {chartData.length === 0 ? (
        <div className="flex h-60 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 text-center px-5">
          <div className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full border-4 border-dashed border-slate-300 dark:border-slate-600 text-xs font-bold text-[#64748B]">
            ₹0
          </div>
          <p className="text-sm font-semibold text-[#16253B] dark:text-slate-200">
            No expenses recorded yet
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400 max-w-xs">
            Add an expense using the + button to see your category breakdown.
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          {/* Fixed-height wrapper with top headroom so floating tooltip stays outside the donut ring */}
          <div
            data-no-swipe="true"
            className="relative h-[270px] sm:h-[285px] w-full max-w-[320px] min-w-[220px]"
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={220}
              minHeight={240}
            >
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="numericTotal"
                  nameKey="category_name"
                  cx="50%"
                  cy="54%"
                  innerRadius={64}
                  outerRadius={94}
                  paddingAngle={3}
                  cornerRadius={8}
                  stroke="none"
                  isAnimationActive={true}
                  onMouseEnter={(_, index) => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={entry.category_id ?? entry.category_name ?? index}
                      fill={entry.resolvedColor}
                      fillOpacity={
                        activeIndex === null || activeIndex === index ? 1 : 0.35
                      }
                      style={{ cursor: "pointer", transition: "fill-opacity 150ms ease" }}
                    />
                  ))}
                </Pie>
                <Tooltip
                  content={<CustomPieTooltip />}
                  position={{ x: 6, y: -4 }}
                  allowEscapeViewBox={{ x: true, y: true }}
                  wrapperStyle={{ zIndex: 30, pointerEvents: "none" }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Center label updates dynamically on slice hover and never collides with tooltip */}
            <div className="pointer-events-none absolute inset-x-0 top-[54%] -translate-y-1/2 flex flex-col items-center justify-center text-center px-16">
              {activeItem ? (
                <>
                  <span className="max-w-[110px] truncate text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
                    {activeItem.category_name}
                  </span>
                  <span className="mt-0.5 text-base sm:text-lg font-extrabold tracking-tight text-[#E53935]">
                    {formatCenterOutflow(activeItem.numericTotal)}
                  </span>
                  <span className="text-[11px] font-bold text-[#64748B] dark:text-slate-300">
                    {activeItem.numericPercentage.toFixed(1)}%
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                    TOTAL SPENT
                  </span>
                  <span className="mt-0.5 text-lg sm:text-xl font-extrabold tracking-tight text-[#E53935]">
                    {formatCenterOutflow(computedTotal)}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Category Legend Below Chart */}
          <div className="mt-3 w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
            {chartData.map((entry, index) => (
              <div
                key={entry.category_id ?? entry.category_name ?? index}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseLeave={() => setActiveIndex(null)}
                className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs transition-colors cursor-default ${
                  activeIndex === index
                    ? "bg-slate-200/80 dark:bg-slate-700/70"
                    : "bg-[#F5F7FA] dark:bg-slate-800/60"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: entry.resolvedColor }}
                  />
                  <span className="truncate font-semibold text-[#16253B] dark:text-slate-200">
                    {entry.category_name}
                  </span>
                </div>
                <div className="shrink-0 flex items-center gap-1.5 text-right">
                  <div>
                    <span className="font-bold text-[#E53935]">
                      {formatOutflow(entry.numericTotal)}
                    </span>
                    <span className="ml-1 text-[#64748B] dark:text-slate-400">
                      {entry.numericPercentage.toFixed(0)}%
                    </span>
                  </div>
                  <FlowBadge type="expense" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
