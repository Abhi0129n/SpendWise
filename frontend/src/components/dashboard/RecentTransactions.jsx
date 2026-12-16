import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import { formatCurrency } from "../../utils/currencyFormatter";
import { formatDate } from "../../utils/dateFormatter";
import CategoryIcon from "../common/CategoryIcon";

export default function RecentTransactions({
  transactions = [],
  categoriesById = {},
}) {
  const latestFive = Array.isArray(transactions) ? transactions.slice(0, 5) : [];

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#16253B] dark:text-white">
            Recent Transactions
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Latest five entries
          </p>
        </div>
        <Link
          to="/transactions"
          className="inline-flex items-center gap-1 rounded-xl bg-[#10B981]/12 px-3 py-1.5 text-xs font-bold text-[#059669] dark:text-[#34D399] hover:bg-[#10B981]/20 transition-colors"
        >
          See all
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {latestFive.length === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/40 text-center px-4">
          <p className="text-sm text-[#64748B] dark:text-slate-400">
            No recent transactions yet. Tap the centered + button to add one.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {latestFive.map((tx, index) => {
            const isIncome = tx.type === "income";
            const cat = categoriesById[tx.category_id];
            const categoryName =
              tx.category_name || tx.category?.name || cat?.name || "Other";
            const categoryColor = tx.category?.color || cat?.color;

            return (
              <div
                key={tx.id ?? index}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-[#F5F7FA]/75 dark:bg-slate-800/40 px-3.5 py-3 hover:bg-[#F5F7FA] dark:hover:bg-slate-800/70 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CategoryIcon
                    name={categoryName}
                    color={categoryColor}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#16253B] dark:text-white">
                      {tx.description || categoryName}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64748B] dark:text-slate-400 truncate">
                      <span>{categoryName}</span>
                      <span>•</span>
                      <span>{formatDate(tx.transaction_date)}</span>
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p
                    className={`text-sm font-bold whitespace-nowrap ${
                      isIncome ? "text-[#10B981]" : "text-[#E53935]"
                    }`}
                  >
                    {isIncome ? "+" : "-"}
                    {formatCurrency(tx.amount, {
                      currency: tx.currency || "INR",
                    })}
                  </p>
                  <span
                    className={`mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-semibold capitalize ${
                      isIncome ? "text-[#10B981]" : "text-[#E53935]/85"
                    }`}
                  >
                    {isIncome ? (
                      <ArrowDownLeft className="h-3 w-3" />
                    ) : (
                      <ArrowUpRight className="h-3 w-3" />
                    )}
                    {tx.type}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
