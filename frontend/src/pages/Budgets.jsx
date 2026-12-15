import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import BudgetForm from "../components/budgets/BudgetForm";
import BudgetProgress from "../components/budgets/BudgetProgress";
import ErrorMessage from "../components/common/ErrorMessage";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { extractApiError } from "../services/api";
import { createBudget, getBudgets } from "../services/budgetService";
import { getCategories } from "../services/transactionService";

export default function Budgets() {
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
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
      setBudgets(Array.isArray(budgetData) ? budgetData : budgetData?.items || []);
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
  }, [loadData]);

  const categoriesById = useMemo(() => {
    const map = {};
    for (const cat of categories) {
      map[cat.id] = cat;
    }
    return map;
  }, [categories]);

  const handleCreateBudget = async (payload) => {
    setIsSubmitting(true);
    setFormError("");
    setSuccessMessage("");
    try {
      await createBudget(payload);
      setSuccessMessage("Budget created successfully.");
      await loadData();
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Budget Management
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Monitor category spending limits and receive early warning indicators.
        </p>
      </div>

      {successMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      <BudgetForm
        categories={categories}
        onSubmit={handleCreateBudget}
        isSubmitting={isSubmitting}
        apiError={formError}
      />

      <ErrorMessage message={listError} onRetry={loadData} />

      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-10 shadow-xs">
          <LoadingSpinner label="Loading budgets..." />
        </div>
      ) : budgets.length === 0 && !listError ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-600">
            No budgets configured yet.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Create a monthly budget above to start tracking category limits.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {budgets.map((budget) => (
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
