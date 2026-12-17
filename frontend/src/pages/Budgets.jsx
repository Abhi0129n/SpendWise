import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Plus } from "lucide-react";
import BudgetForm from "../components/budgets/BudgetForm";
import BudgetProgress from "../components/budgets/BudgetProgress";
import BudgetAlertsCard from "../components/common/BudgetAlertsCard";
import ErrorMessage from "../components/common/ErrorMessage";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { extractApiError } from "../services/api";
import { createBudget, getBudgets } from "../services/budgetService";
import { getCategories } from "../services/transactionService";
import { formatCurrency } from "../utils/currencyFormatter";
import { getCurrentMonthISO } from "../utils/dateFormatter";

function CircularBudgetRing({ percentage }) {
  const clamped = Math.max(0, Math.min(Number(percentage) || 0, 100));
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    percentage >= 100 ? "#E53935" : percentage >= 80 ? "#F2B51D" : "#10B981";

  return (
    <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
      <svg className="h-28 w-28 -rotate-90" viewBox="0 0 104 104">
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="10"
        />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
        <span className="text-xl font-extrabold leading-none">
          {Number(percentage || 0).toFixed(0)}%
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/80">
          Used
        </span>
      </div>
    </div>
  );
}

export default function Budgets() {
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthISO());
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [showForm, setShowForm] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setListError("");
    try {
      const [budgetData, categoryData] = await Promise.all([
        getBudgets(),
        getCategories("expense").catch(() => []),
      ]);
      setBudgets(
        Array.isArray(budgetData) ? budgetData : budgetData?.items || []
      );
      setCategories(Array.isArray(categoryData) ? categoryData : []);
    } catch (err) {
      setListError(extractApiError(err, "Unable to load budgets right now."));
      setBudgets([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const handleRefresh = () => loadData();
    window.addEventListener("spendwise:transactions-updated", handleRefresh);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleRefresh);
    };
  }, [loadData]);

  const categoriesById = useMemo(() => {
    const map = {};
    for (const cat of categories) {
      map[cat.id] = cat;
    }
    return map;
  }, [categories]);

  const filteredBudgets = useMemo(() => {
    if (!selectedMonth) return budgets;
    const matches = budgets.filter((b) =>
      String(b.start_date || "").startsWith(selectedMonth)
    );
    return matches.length > 0 ? matches : budgets;
  }, [budgets, selectedMonth]);

  const totals = useMemo(() => {
    let allocated = 0;
    let spent = 0;
    let remaining = 0;
    for (const b of filteredBudgets) {
      allocated += Number(b.amount || 0);
      spent += Number(b.spent_amount || 0);
      remaining += Number(b.remaining_amount || 0);
    }
    const percentage = allocated > 0 ? (spent / allocated) * 100 : 0;
    return { allocated, spent, remaining, percentage };
  }, [filteredBudgets]);

  const handleCreateBudget = async (payload) => {
    setIsSubmitting(true);
    setFormError("");
    setSuccessMessage("");
    try {
      await createBudget(payload);
      setSuccessMessage("Budget created successfully.");
      setShowForm(false);
      await loadData();
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
      return true;
    } catch (err) {
      setFormError(
        extractApiError(err, "Unable to create budget. Please try again.")
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Blue Gradient Header + Circular Budget Summary */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Budget</h1>
            <p className="mt-1 text-xs sm:text-sm text-white/85">
              Plan category limits and monitor real-time utilization
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Filter budgets by month"
              className="rounded-2xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xs focus:outline-none [color-scheme:dark]"
            />
            <button
              type="button"
              onClick={() => setShowForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#10B981] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#059669] active:scale-95 transition-all"
            >
              <Plus className="h-4 w-4" />
              <span>Add Budget</span>
              {showForm ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center gap-5 rounded-2xl bg-white/12 p-4 backdrop-blur-xs border border-white/15">
          <CircularBudgetRing percentage={totals.percentage} />

          <div className="grid w-full grid-cols-3 gap-3 text-center sm:text-left">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-white/80">
                Total Allocated
              </p>
              <p className="mt-1 text-sm sm:text-lg font-extrabold truncate">
                {formatCurrency(totals.allocated, {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-white/80">Total Spent</p>
              <p className="mt-1 text-sm sm:text-lg font-extrabold text-[#FF8A80] truncate">
                {formatCurrency(totals.spent, {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-white/80">Remaining</p>
              <p className="mt-1 text-sm sm:text-lg font-extrabold text-[#34D399] truncate">
                {formatCurrency(totals.remaining, {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
          </div>
        </div>
      </section>

      {successMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm font-semibold text-[#13855f] dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      {showForm ? (
        <BudgetForm
          categories={categories}
          onSubmit={handleCreateBudget}
          isSubmitting={isSubmitting}
          apiError={formError}
        />
      ) : null}

      {filteredBudgets.length > 0 || !isLoading ? (
        <BudgetAlertsCard compact />
      ) : null}

      <ErrorMessage message={listError} onRetry={loadData} />

      {isLoading ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] py-10 shadow-xs">
          <LoadingSpinner label="Loading budgets..." />
        </div>
      ) : filteredBudgets.length === 0 && !listError ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] p-10 text-center">
          <p className="text-sm font-semibold text-[#16253B] dark:text-white">
            No budgets configured yet.
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Tap &ldquo;Add Budget&rdquo; above to set a monthly spending cap.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredBudgets.map((budget) => (
            <BudgetProgress
              key={budget.id}
              budget={budget}
              category={categoriesById[budget.category_id]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
