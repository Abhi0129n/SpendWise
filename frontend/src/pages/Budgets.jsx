import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Plus } from "lucide-react";
import BudgetForm from "../components/budgets/BudgetForm";
import BudgetProgress from "../components/budgets/BudgetProgress";
import ConfirmDialog from "../components/common/ConfirmDialog";
import ErrorMessage from "../components/common/ErrorMessage";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { useNotifications } from "../hooks/useNotifications";
import { extractApiError } from "../services/api";
import {
  createBudget,
  deleteBudget,
  getBudgets,
  updateBudget,
} from "../services/budgetService";
import { getDashboardSummary } from "../services/dashboardService";
import { getCategories } from "../services/transactionService";
import { formatCurrency } from "../utils/currencyFormatter";
import { getCurrentMonthISO } from "../utils/dateFormatter";

function CircularBudgetRing({ percentage }) {
  const safePct = Number.isFinite(Number(percentage))
    ? Math.max(0, Number(percentage))
    : 0;
  const clamped = Math.min(safePct, 100);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    safePct >= 100 ? "#E53935" : safePct >= 80 ? "#F2B51D" : "#10B981";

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
          {safePct.toFixed(0)}%
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/80">
          Used
        </span>
      </div>
    </div>
  );
}

export default function Budgets() {
  const { preferences, savePreferences } = useNotifications();
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthISO());
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [monthlyExpense, setMonthlyExpense] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [monthlyBudgetInput, setMonthlyBudgetInput] = useState("");
  const [savingMonthlyBudget, setSavingMonthlyBudget] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (preferences?.monthly_budget_amount) {
      setMonthlyBudgetInput(String(Number(preferences.monthly_budget_amount)));
    }
  }, [preferences?.monthly_budget_amount]);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setListError("");
    try {
      const [budgetData, categoryData, summaryData] = await Promise.all([
        getBudgets(),
        getCategories("expense").catch(() => []),
        getDashboardSummary(selectedMonth).catch(() => null),
      ]);
      setBudgets(
        Array.isArray(budgetData) ? budgetData : budgetData?.items || []
      );
      setCategories(Array.isArray(categoryData) ? categoryData : []);
      setMonthlyExpense(Number(summaryData?.total_expense ?? 0));
    } catch (err) {
      setListError(extractApiError(err, "Unable to load budgets right now."));
      setBudgets([]);
    } finally {
      setIsLoading(false);
    }
  }, [selectedMonth]);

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

  const rawOverallLimit = Number(preferences?.monthly_budget_amount);
  const overallMonthlyLimit =
    Number.isFinite(rawOverallLimit) && rawOverallLimit > 0 ? rawOverallLimit : 0;
  const safeMonthlyExpense =
    Number.isFinite(Number(monthlyExpense)) && Number(monthlyExpense) > 0
      ? Number(monthlyExpense)
      : 0;
  const overallMonthlyPct =
    overallMonthlyLimit > 0 ? (safeMonthlyExpense / overallMonthlyLimit) * 100 : 0;
  const overallClampedWidth = Math.min(100, Math.max(0, overallMonthlyPct));
  const rawWarnThreshold = Number(preferences?.warning_threshold ?? 80);
  const overallWarningThreshold = Number.isFinite(rawWarnThreshold)
    ? Math.min(99, Math.max(1, rawWarnThreshold))
    : 80;

  const handleSaveBudget = async (payload) => {
    setIsSubmitting(true);
    setFormError("");
    setSuccessMessage("");
    try {
      if (editingBudget) {
        await updateBudget(editingBudget.id, payload);
        setSuccessMessage("Budget updated and thresholds recalculated.");
        setEditingBudget(null);
      } else {
        await createBudget(payload);
        setSuccessMessage("Budget created successfully.");
      }
      setShowForm(false);
      await loadData();
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
      return true;
    } catch (err) {
      setFormError(
        extractApiError(err, "Unable to save budget. Please try again.")
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteBudget(deleteTarget.id);
      setDeleteTarget(null);
      setSuccessMessage("Budget deleted.");
      await loadData();
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
    } catch (err) {
      setListError(extractApiError(err, "Unable to delete budget."));
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveOverallMonthlyBudget = async (e) => {
    e.preventDefault();
    const numeric = Number(monthlyBudgetInput);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    setSavingMonthlyBudget(true);
    setListError("");
    try {
      await savePreferences({ monthly_budget_amount: numeric });
      setSuccessMessage("Overall monthly spending budget updated.");
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
    } catch (err) {
      setListError(extractApiError(err, "Could not update monthly budget limit."));
    } finally {
      setSavingMonthlyBudget(false);
    }
  };

  const isFormOpen = showForm || Boolean(editingBudget);

  return (
    <div className="space-y-5">
      {/* Header + Circular Budget Summary */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Budget</h1>
            <p className="mt-1 text-xs sm:text-sm text-white/85">
              Plan category &amp; monthly limits with real-time threshold alerts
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
              onClick={() => {
                if (editingBudget) {
                  setEditingBudget(null);
                  setShowForm(false);
                } else {
                  setShowForm((prev) => !prev);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-[#10B981] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#059669] active:scale-95 transition-all"
            >
              <Plus className="h-4 w-4" />
              <span>Add Budget</span>
              {isFormOpen ? (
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
          className="flex items-center gap-2 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm font-semibold text-[#059669] dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      {isFormOpen ? (
        <BudgetForm
          key={editingBudget?.id ?? "new-budget"}
          categories={categories}
          editingBudget={editingBudget}
          onCancelEdit={() => {
            setEditingBudget(null);
            setShowForm(false);
            setFormError("");
          }}
          onSubmit={handleSaveBudget}
          isSubmitting={isSubmitting}
          apiError={formError}
        />
      ) : null}

      {/* Overall Monthly Spending Budget Card */}
      <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#16253B] dark:text-white">
              Overall Monthly Spending Budget
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Triggers monthly warning ({Number(preferences?.warning_threshold ?? 80)}%), reached (100%), and exceeded (&gt;100%) alerts
            </p>
          </div>

          <form
            onSubmit={handleSaveOverallMonthlyBudget}
            className="flex items-center gap-2"
          >
            <input
              type="number"
              min="1"
              step="1"
              value={monthlyBudgetInput}
              onChange={(e) => setMonthlyBudgetInput(e.target.value)}
              placeholder="e.g., 10000"
              aria-label="Overall monthly budget limit in INR"
              className="w-32 sm:w-36 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
            />
            <button
              type="submit"
              disabled={savingMonthlyBudget || !monthlyBudgetInput}
              className="rounded-xl bg-[#10B981] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#059669] disabled:opacity-50"
            >
              {savingMonthlyBudget ? "Saving..." : "Set Limit"}
            </button>
          </form>
        </div>

        {overallMonthlyLimit > 0 ? (
          <div className="space-y-2 pt-1 min-w-0">
            <div
              role="progressbar"
              aria-label="Overall monthly spending budget progress"
              aria-valuenow={Math.round(overallMonthlyPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-3 w-full overflow-hidden rounded-full bg-[#F5F7FA] dark:bg-slate-800"
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${overallClampedWidth}%`,
                  backgroundColor:
                    overallMonthlyPct >= 100
                      ? "#E53935"
                      : overallMonthlyPct >= overallWarningThreshold
                      ? "#F2B51D"
                      : "#10B981",
                }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
              <span className="text-[#64748B] dark:text-slate-400">
                Spent {formatCurrency(safeMonthlyExpense)} of{" "}
                {formatCurrency(overallMonthlyLimit)}
              </span>
              <span
                className={
                  overallMonthlyPct >= 100
                    ? "text-[#E53935] font-bold"
                    : overallMonthlyPct >= overallWarningThreshold
                    ? "text-[#b58308] dark:text-amber-300 font-bold"
                    : "text-[#10B981] font-bold"
                }
              >
                {overallMonthlyPct.toFixed(0)}% used
              </span>
            </div>
          </div>
        ) : null}
      </section>

      <ErrorMessage message={listError} onRetry={loadData} />

      {isLoading ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] py-10 shadow-xs">
          <LoadingSpinner label="Loading budgets..." />
        </div>
      ) : filteredBudgets.length === 0 && !listError ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] p-10 text-center">
          <p className="text-sm font-semibold text-[#16253B] dark:text-white">
            No category budgets configured yet.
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
              onEdit={(b) => {
                setEditingBudget(b);
                setShowForm(true);
                setFormError("");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onDelete={(b) => setDeleteTarget(b)}
            />
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Budget"
        message={`Remove the "${
          deleteTarget?.category_name || "selected"
        }" budget? Existing transactions will not be deleted.`}
        confirmLabel="Delete"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
