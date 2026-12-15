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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {isEditing ? "Edit Transaction" : "Add Transaction"}
          </h3>
          <p className="text-xs text-slate-500">
            {isEditing
              ? "Update the selected income or expense entry"
              : "Record a new income or expense in INR"}
          </p>
        </div>

        {isEditing && onCancelEdit ? (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <X className="h-3.5 w-3.5" />
            Cancel Edit
          </button>
        ) : null}
      </div>

      <ErrorMessage message={apiError} className="mb-4" />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Expense / Income Toggle */}
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Transaction Type
          </span>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => handleTypeChange("expense")}
              className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                formData.type === "expense"
                  ? "bg-white text-rose-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange("income")}
              className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
                formData.type === "income"
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Income
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Amount */}
          <div>
            <label
              htmlFor="tx-amount"
              className="block text-sm font-medium text-slate-700 mb-1"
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

          {/* Transaction Date */}
          <div>
            <label
              htmlFor="tx-date"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Transaction Date
            </label>
            <input
              id="tx-date"
              name="transaction_date"
              type="date"
              value={formData.transaction_date}
              onChange={handleChange}
              className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                fieldErrors.transaction_date
                  ? "border-rose-400 focus:ring-rose-200"
                  : "border-slate-300 focus:border-slate-900 focus:ring-slate-200"
              }`}
            />
            {fieldErrors.transaction_date ? (
              <p className="mt-1 text-xs text-rose-600">
                {fieldErrors.transaction_date}
              </p>
            ) : null}
          </div>
        </div>

        {/* Description + Auto-Suggest Placeholder */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label
              htmlFor="tx-description"
              className="block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <button
              type="button"
              disabled
              title="ML category prediction will be connected in a future phase"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-500 cursor-not-allowed"
            >
              <Sparkles className="h-3 w-3 text-amber-500" />
              Auto-Suggest Category (Coming Soon)
            </button>
          </div>
          <input
            id="tx-description"
            name="description"
            type="text"
            value={formData.description}
            onChange={handleChange}
            placeholder="e.g., Office lunch, Monthly salary"
            className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
              fieldErrors.description
                ? "border-rose-400 focus:ring-rose-200"
                : "border-slate-300 focus:border-slate-900 focus:ring-slate-200"
            }`}
          />
          {fieldErrors.description ? (
            <p className="mt-1 text-xs text-rose-600">
              {fieldErrors.description}
            </p>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Category */}
          <div>
            <label
              htmlFor="tx-category"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Category
            </label>
            <select
              id="tx-category"
              name="category_id"
              value={formData.category_id}
              onChange={handleChange}
              className={`w-full rounded-xl border bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                fieldErrors.category_id
                  ? "border-rose-400 focus:ring-rose-200"
                  : "border-slate-300 focus:border-slate-900 focus:ring-slate-200"
              }`}
            >
              <option value="">Select a category</option>
              {filteredCategories.map((cat) => (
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

          {/* Notes */}
          <div>
            <label
              htmlFor="tx-notes"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Notes <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="tx-notes"
              name="notes"
              type="text"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Additional details"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </div>
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-slate-800 disabled:opacity-60 transition-colors"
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
