import { Pencil, Trash2 } from "lucide-react";
import { formatCurrency } from "../../utils/currencyFormatter";
import { formatDate } from "../../utils/dateFormatter";
import CategoryIcon from "../common/CategoryIcon";
import LoadingSpinner from "../common/LoadingSpinner";

function groupTransactionsByDate(transactions) {
  const groups = [];
  const map = new Map();

  for (const tx of transactions) {
    const key = String(tx.transaction_date || "Unknown").slice(0, 10);
    if (!map.has(key)) {
      const entry = { dateKey: key, items: [] };
      map.set(key, entry);
      groups.push(entry);
    }
    map.get(key).items.push(tx);
  }
  return groups;
}

export default function TransactionTable({
  transactions = [],
  categoriesById = {},
  isLoading = false,
  onEdit,
  onDeleteRequest,
}) {
  const groups = groupTransactionsByDate(transactions);

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] py-10 shadow-xs">
          <LoadingSpinner label="Loading transactions..." />
        </div>
      ) : transactions.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-6 py-12 text-center shadow-xs">
          <p className="text-sm font-semibold text-[#16253B] dark:text-slate-200">
            No transactions match your current filters.
          </p>
          <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
            Adjust your filters or tap the centered + button to add a transaction.
          </p>
        </div>
      ) : (
        groups.map((group) => (
          <section
            key={group.dateKey}
            className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 sm:p-5 shadow-xs"
          >
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                {formatDate(group.dateKey)}
              </h4>
              <span className="text-xs font-medium text-[#64748B]">
                {group.items.length}{" "}
                {group.items.length === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="space-y-2.5">
              {group.items.map((tx) => {
                const isIncome = tx.type === "income";
                const category = categoriesById[tx.category_id];
                const categoryName =
                  tx.category_name ||
                  tx.category?.name ||
                  category?.name ||
                  "Other";
                const categoryColor = tx.category?.color || category?.color;

                return (
                  <div
                    key={tx.id}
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
                        <p className="truncate text-xs text-[#64748B] dark:text-slate-400">
                          {categoryName}
                          {tx.notes ? ` · ${tx.notes}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      <div className="text-right">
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
                          className={`block text-[11px] font-medium capitalize ${
                            isIncome ? "text-[#10B981]" : "text-[#E53935]/80"
                          }`}
                        >
                          {tx.type}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Edit ${tx.description || "transaction"}`}
                          className="rounded-xl p-2 text-[#64748B] hover:bg-white dark:hover:bg-slate-700 hover:text-[#10B981] transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRequest(tx)}
                          aria-label={`Delete ${tx.description || "transaction"}`}
                          className="rounded-xl p-2 text-[#E53935]/80 hover:bg-[#E53935]/10 hover:text-[#E53935] transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
