import { useState } from "react";
import { X } from "lucide-react";
import ErrorMessage from "../common/ErrorMessage";
import { getTodayISO, toISODateInput } from "../../utils/dateFormatter";
import { isRequired, validateBudgetAmount } from "../../utils/validators";

const createInitialState = (editingBudget) => ({
  category_id: editingBudget?.category_id ? String(editingBudget.category_id) : "",
  amount: editingBudget?.amount !== undefined ? String(editingBudget.amount) : "",
  alert_threshold:
    editingBudget?.alert_threshold !== undefined
      ? String(Number(editingBudget.alert_threshold))
      : "80",
  start_date: editingBudget?.start_date
    ? toISODateInput(editingBudget.start_date)
    : getTodayISO(),
});

export default function BudgetForm({
  categories = [],
  editingBudget = null,
  onCancelEdit,
  onSubmit,
  isSubmitting = false,
  apiError = "",
}) {
  const [formData, setFormData] = useState(() =>
    createInitialState(editingBudget)
  );
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const validate = () => {
    const errors = {};
    if (!editingBudget && !isRequired(formData.category_id)) {
      errors.category_id = "Please select an expense category.";
    }

    const amountError = validateBudgetAmount(formData.amount);
    if (amountError) errors.amount = amountError;

    const threshold = Number(formData.alert_threshold);
    if (
      !isRequired(formData.alert_threshold) ||
      Number.isNaN(threshold) ||
      threshold <= 0 ||
      threshold > 100
    ) {
      errors.alert_threshold = "Alert threshold must be between 1 and 100%.";
    }

    if (!isRequired(formData.start_date)) {
      errors.start_date = "Start date is required.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = editingBudget
      ? {
          amount: Number(formData.amount),
          start_date: formData.start_date,
          alert_threshold: Number(formData.alert_threshold),
        }
      : {
          category_id: Number(formData.category_id),
          amount: Number(formData.amount),
          period: "monthly",
          start_date: formData.start_date,
          alert_threshold: Number(formData.alert_threshold),
        };

    const succeeded = await onSubmit(payload);
    if (succeeded && !editingBudget) {
      setFormData(createInitialState(null));
      setFieldErrors({});
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 sm:p-6 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#16253B] dark:text-white">
            {editingBudget
              ? `Edit ${editingBudget.category_name || "Category"} Budget`
              : "Create Monthly Budget"}
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            {editingBudget
              ? "Modify budget amount or warning threshold to recalculate alerts"
              : "Set a spending limit and alert threshold for an expense category"}
          </p>
        </div>

        {editingBudget && onCancelEdit ? (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>
        ) : null}
      </div>

      <ErrorMessage message={apiError} className="mb-4" />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="budget-category"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
            >
              Category
            </label>
            <select
              id="budget-category"
              name="category_id"
              disabled={Boolean(editingBudget)}
              value={formData.category_id}
              onChange={handleChange}
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 disabled:opacity-60 ${
                fieldErrors.category_id
                  ? "border-[#E53935] focus:ring-[#E53935]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#10B981] focus:ring-[#10B981]/20"
              }`}
            >
              <option value="">Select category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {fieldErrors.category_id ? (
              <p className="mt-1 text-xs text-[#E53935]">
                {fieldErrors.category_id}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="budget-amount"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
            >
              Monthly Budget (₹)
            </label>
            <input
              id="budget-amount"
              name="amount"
              type="number"
              min="1"
              step="0.01"
              value={formData.amount}
              onChange={handleChange}
              placeholder="10000"
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm font-semibold text-[#16253B] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.amount
                  ? "border-[#E53935] focus:ring-[#E53935]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#10B981] focus:ring-[#10B981]/20"
              }`}
            />
            {fieldErrors.amount ? (
              <p className="mt-1 text-xs text-[#E53935]">{fieldErrors.amount}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="budget-threshold"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
            >
              Alert Threshold (%)
            </label>
            <input
              id="budget-threshold"
              name="alert_threshold"
              type="number"
              min="1"
              max="100"
              step="1"
              value={formData.alert_threshold}
              onChange={handleChange}
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.alert_threshold
                  ? "border-[#E53935] focus:ring-[#E53935]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#10B981] focus:ring-[#10B981]/20"
              }`}
            />
            {fieldErrors.alert_threshold ? (
              <p className="mt-1 text-xs text-[#E53935]">
                {fieldErrors.alert_threshold}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="budget-start-date"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
            >
              Start Date
            </label>
            <input
              id="budget-start-date"
              name="start_date"
              type="date"
              value={formData.start_date}
              onChange={handleChange}
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.start_date
                  ? "border-[#E53935] focus:ring-[#E53935]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#10B981] focus:ring-[#10B981]/20"
              }`}
            />
            {fieldErrors.start_date ? (
              <p className="mt-1 text-xs text-[#E53935]">
                {fieldErrors.start_date}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-[#10B981]/25 hover:bg-[#059669] active:scale-[0.99] disabled:opacity-60 transition-all"
          >
            {isSubmitting
              ? "Saving Budget..."
              : editingBudget
              ? "Update Budget"
              : "Create Budget"}
          </button>
        </div>
      </form>
    </div>
  );
}
