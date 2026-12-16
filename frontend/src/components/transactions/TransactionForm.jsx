import { useState } from "react";
import { Sparkles, X } from "lucide-react";
import ErrorMessage from "../common/ErrorMessage";
import { getTodayISO, toISODateInput } from "../../utils/dateFormatter";
import {
  isRequired,
  validateTransactionAmount,
} from "../../utils/validators";

const createInitialState = (tx) => ({
  type: tx?.type || "expense",
  amount: tx?.amount !== undefined && tx?.amount !== null ? String(tx.amount) : "",
  category_id:
    tx?.category_id !== undefined && tx?.category_id !== null
      ? String(tx.category_id)
      : "",
  description: tx?.description || "",
  transaction_date: tx?.transaction_date
    ? toISODateInput(tx.transaction_date)
    : getTodayISO(),
  notes: tx?.notes || "",
});

export default function TransactionForm({
  categories = [],
  editingTransaction = null,
  onCancelEdit,
  onSubmit,
  isSubmitting = false,
  apiError = "",
}) {
  const [formData, setFormData] = useState(() =>
    createInitialState(editingTransaction)
  );
  const [fieldErrors, setFieldErrors] = useState({});

  const filteredCategories = categories.filter(
    (cat) => !cat.type || cat.type === formData.type
  );

  const handleTypeChange = (nextType) => {
    setFormData((prev) => ({
      ...prev,
      type: nextType,
      category_id: "",
    }));
    setFieldErrors((prev) => ({ ...prev, category_id: "" }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const validate = () => {
    const errors = {};
    const amountError = validateTransactionAmount(formData.amount);
    if (amountError) errors.amount = amountError;

    if (!isRequired(formData.category_id)) {
      errors.category_id = "Please select a category.";
    }
    if (!isRequired(formData.description)) {
      errors.description = "Description is required.";
    }
    if (!isRequired(formData.transaction_date)) {
      errors.transaction_date = "Transaction date is required.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      category_id: Number(formData.category_id),
      type: formData.type,
      amount: Number(formData.amount),
      currency: "INR",
      description: formData.description.trim(),
      notes: formData.notes.trim(),
      transaction_date: formData.transaction_date,
    };

    const succeeded = await onSubmit(payload);
    if (succeeded && !editingTransaction) {
      setFormData(createInitialState(null));
      setFieldErrors({});
    }
  };

  const isEditing = Boolean(editingTransaction);

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 sm:p-6 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#202633] dark:text-white">
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </h3>
          <p className="text-xs text-[#8A93A2] dark:text-slate-400">
            {isEditing
              ? "Update the selected income or expense entry"
              : "Record a new income or expense in INR"}
          </p>
        </div>

        {isEditing && onCancelEdit ? (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-[#8A93A2] hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>
        ) : null}
      </div>

      <ErrorMessage message={apiError} className="mb-4" />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F5F7FA] dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => handleTypeChange("expense")}
            className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
              formData.type === "expense"
                ? "bg-[#F05A36] text-white shadow-xs"
                : "text-[#8A93A2] hover:text-[#202633] dark:hover:text-white"
            }`}
          >
            Expense
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange("income")}
            className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
              formData.type === "income"
                ? "bg-[#20B887] text-white shadow-xs"
                : "text-[#8A93A2] hover:text-[#202633] dark:hover:text-white"
            }`}
          >
            Income
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="tx-amount"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Amount (₹)
            </label>
            <input
              id="tx-amount"
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={formData.amount}
              onChange={handleChange}
              placeholder="500.00"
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
              htmlFor="tx-date"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Transaction Date
            </label>
            <input
              id="tx-date"
              name="transaction_date"
              type="date"
              value={formData.transaction_date}
              onChange={handleChange}
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.transaction_date
                  ? "border-[#F05A36] focus:ring-[#F05A36]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#2864F0] focus:ring-[#2864F0]/20"
              }`}
            />
            {fieldErrors.transaction_date ? (
              <p className="mt-1 text-xs text-[#F05A36]">
                {fieldErrors.transaction_date}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="tx-description"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2]"
            >
              Description
            </label>
            <button
              type="button"
              disabled
              title="ML category prediction will be connected in a future phase"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-[#8A93A2] cursor-not-allowed"
            >
              <Sparkles className="h-3 w-3 text-[#F2B51D]" />
              Auto-Suggest Category (Soon)
            </button>
          </div>
          <input
            id="tx-description"
            name="description"
            type="text"
            value={formData.description}
            onChange={handleChange}
            placeholder="e.g., Office lunch, Monthly salary"
            className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
              fieldErrors.description
                ? "border-[#F05A36] focus:ring-[#F05A36]/20"
                : "border-slate-200 dark:border-slate-700 focus:border-[#2864F0] focus:ring-[#2864F0]/20"
            }`}
          />
          {fieldErrors.description ? (
            <p className="mt-1 text-xs text-[#F05A36]">
              {fieldErrors.description}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="tx-category"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Category
            </label>
            <select
              id="tx-category"
              name="category_id"
              value={formData.category_id}
              onChange={handleChange}
              className={`w-full rounded-2xl border bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 ${
                fieldErrors.category_id
                  ? "border-[#F05A36] focus:ring-[#F05A36]/20"
                  : "border-slate-200 dark:border-slate-700 focus:border-[#2864F0] focus:ring-[#2864F0]/20"
              }`}
            >
              <option value="">Select a category</option>
              {filteredCategories.map((cat) => (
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
              htmlFor="tx-notes"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Notes <span className="font-normal">(optional)</span>
            </label>
            <input
              id="tx-notes"
              name="notes"
              type="text"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Additional details"
              className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:border-[#2864F0] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2864F0]/20"
            />
          </div>
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-2xl bg-[#2864F0] px-6 py-2.5 text-sm font-bold text-white shadow-sm shadow-[#2864F0]/25 hover:bg-[#3978F6] active:scale-[0.99] disabled:opacity-60 transition-all"
          >
            {isSubmitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                {isEditing ? "Saving..." : "Adding..."}
              </>
            ) : isEditing ? (
              "Update Transaction"
            ) : (
              "Add Transaction"
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
