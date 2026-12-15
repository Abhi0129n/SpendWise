import { Link } from "react-router-dom";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { formatCurrency } from "../../utils/currencyFormatter";
import { formatDate } from "../../utils/dateFormatter";

export default function RecentTransactions({ transactions = [] }) {
  const latestFive = Array.isArray(transactions) ? transactions.slice(0, 5) : [];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Recent Transactions
          </h3>
          <p className="text-xs text-slate-500">
            Latest five financial entries
          </p>
        </div>
        <Link
          to="/transactions"
          className="text-xs font-semibold text-slate-900 hover:underline"
        >
          View all
        </Link>
      </div>

      {latestFive.length === 0 ? (
        <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center px-4">
          <p className="text-sm text-slate-500">
            No recent transactions yet. Add your first transaction to see it here.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-4">Description</th>
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pr-4">Type</th>
                <th className="py-3 pr-4">Date</th>
                <th className="py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {latestFive.map((tx, index) => {
                const isIncome = tx.type === "income";
                return (
                  <tr key={tx.id ?? index} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {tx.description || "Untitled transaction"}
                    </td>
                    <td className="py-3 pr-4 text-slate-600">
                      {tx.category_name || tx.category?.name || "Uncategorized"}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          isIncome
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="h-3 w-3" />
                        ) : (
                          <ArrowUpRight className="h-3 w-3" />
                        )}
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-600 whitespace-nowrap">
                      {formatDate(tx.transaction_date)}
                    </td>
                    <td
                      className={`py-3 text-right font-semibold whitespace-nowrap ${
                        isIncome ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {isIncome ? "+" : "-"}
                      {formatCurrency(tx.amount, {
                        currency: tx.currency || "INR",
                      })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
