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
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 sm:p-6 shadow-xs">
      <div className="mb-4">
        <h3 className="text-base font-bold text-[#202633] dark:text-white">
          Create Monthly Budget
        </h3>
        <p className="text-xs text-[#8A93A2] dark:text-slate-400">
          Set a spending limit and alert threshold for an expense category
        </p>
      </div>

      <ErrorMessage message={apiError} className="mb-4" />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="budget-category"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Category
            </label>
            <select
              id="budget-category"
              name="category_id"
              value={formData.category_id}
              onChange={handleChange}
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.category_id
                  ? "border-[#F05A36] focus:ring-[#F05A36]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#2864F0] focus:ring-[#2864F0]/20"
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
              <p className="mt-1 text-xs text-[#F05A36]">
                {fieldErrors.category_id}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="budget-amount"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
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
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm font-semibold text-[#202633] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.amount
                  ? "border-[#F05A36] focus:ring-[#F05A36]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#2864F0] focus:ring-[#2864F0]/20"
              }`}
            />
            {fieldErrors.amount ? (
              <p className="mt-1 text-xs text-[#F05A36]">{fieldErrors.amount}</p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="budget-threshold"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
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
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.alert_threshold
                  ? "border-[#F05A36] focus:ring-[#F05A36]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#2864F0] focus:ring-[#2864F0]/20"
              }`}
            />
            {fieldErrors.alert_threshold ? (
              <p className="mt-1 text-xs text-[#F05A36]">
                {fieldErrors.alert_threshold}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="budget-start-date"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Start Date
            </label>
            <input
              id="budget-start-date"
              name="start_date"
              type="date"
              value={formData.start_date}
              onChange={handleChange}
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.start_date
                  ? "border-[#F05A36] focus:ring-[#F05A36]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#2864F0] focus:ring-[#2864F0]/20"
              }`}
            />
            {fieldErrors.start_date ? (
              <p className="mt-1 text-xs text-[#F05A36]">
                {fieldErrors.start_date}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-[#2864F0] px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-[#2864F0]/25 hover:bg-[#3978F6] active:scale-[0.99] disabled:opacity-60 transition-all"
          >
            {isSubmitting ? "Saving Budget..." : "Create Budget"}
          </button>
        </div>
      </form>
    </div>
  );
}
