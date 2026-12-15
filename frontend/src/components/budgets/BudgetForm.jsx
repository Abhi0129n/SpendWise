import { useState } from "react";
import ErrorMessage from "../common/ErrorMessage";
import { getTodayISO } from "../../utils/dateFormatter";
import { isRequired, validateBudgetAmount } from "../../utils/validators";

const createInitialState = () => ({
  category_id: "",
  amount: "",
  alert_threshold: "80",
  start_date: getTodayISO(),
});

export default function BudgetForm({
  categories = [],
  onSubmit,
  isSubmitting = false,
  apiError = "",
}) {
  const [formData, setFormData] = useState(createInitialState);
  const [fieldErrors, setFieldErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const validate = () => {
    const errors = {};
    if (!isRequired(formData.category_id)) {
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

    const succeeded = await onSubmit({
      category_id: Number(formData.category_id),
      amount: Number(formData.amount),
      period: "monthly",
      start_date: formData.start_date,
      alert_threshold: Number(formData.alert_threshold),
    });

    if (succeeded) {
      setFormData(createInitialState());
      setFieldErrors({});
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-900">
          Create Monthly Budget
        </h3>
        <p className="text-xs text-slate-500">
          Set a spending limit and alert threshold for an expense category
        </p>
      </div>

      <ErrorMessage message={apiError} className="mb-4" />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Category */}
          <div>
            <label
              htmlFor="budget-category"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Category
            </label>
            <select
              id="budget-category"
              name="category_id"
              value={formData.category_id}
              onChange={handleChange}
              className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                fieldErrors.category_id
                  ? "border-rose-400 focus:ring-rose-200"
                  : "border-slate-300 focus:border-slate-900 focus:ring-slate-200"
              }`}
            >
              <option value="">Select category</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.icon ? `${cat.icon} ` : ""}
                  {cat.name}
                </option>
              ))}
            </select>
            {fieldErrors.category_id ? (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.category_id}
              </p>
            ) : null}
          </div>

          {/* Monthly Amount */}
          <div>
            <label
              htmlFor="budget-amount"
              className="block text-sm font-medium text-slate-700 mb-1"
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
              className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                fieldErrors.amount
                  ? "border-rose-400 focus:ring-rose-200"
                  : "border-slate-300 focus:border-slate-900 focus:ring-slate-200"
              }`}
            />
            {fieldErrors.amount ? (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.amount}</p>
            ) : null}
          </div>

          {/* Alert Threshold */}
          <div>
            <label
              htmlFor="budget-threshold"
              className="block text-sm font-medium text-slate-700 mb-1"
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
              className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                fieldErrors.alert_threshold
                  ? "border-rose-400 focus:ring-rose-200"
                  : "border-slate-300 focus:border-slate-900 focus:ring-slate-200"
              }`}
            />
            {fieldErrors.alert_threshold ? (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.alert_threshold}
              </p>
            ) : null}
          </div>

          {/* Start Date */}
          <div>
            <label
              htmlFor="budget-start-date"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Start Date
            </label>
            <input
              id="budget-start-date"
              name="start_date"
              type="date"
              value={formData.start_date}
              onChange={handleChange}
              className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                fieldErrors.start_date
                  ? "border-rose-400 focus:ring-rose-200"
                  : "border-slate-300 focus:border-slate-900 focus:ring-slate-200"
              }`}
            />
            {fieldErrors.start_date ? (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.start_date}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            {isSubmitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                Saving Budget...
              </>
            ) : (
              "Create Budget"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
