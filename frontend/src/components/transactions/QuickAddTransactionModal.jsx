import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { extractApiError } from "../../services/api";
import { createTransaction, getCategories } from "../../services/transactionService";
import { getTodayISO } from "../../utils/dateFormatter";
import { isRequired, validateTransactionAmount } from "../../utils/validators";
import CategoryIcon from "../common/CategoryIcon";
import ErrorMessage from "../common/ErrorMessage";

export default function QuickAddTransactionModal({ isOpen, onClose }) {
  const [type, setType] = useState("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [transactionDate, setTransactionDate] = useState(getTodayISO);
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");

  const [categories, setCategories] = useState([]);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setApiError("");
    setFieldErrors({});
    setTransactionDate(getTodayISO());

    const loadCategories = async () => {
      try {
        const [exp, inc] = await Promise.all([
          getCategories("expense"),
          getCategories("income"),
        ]);
        if (!active) return;
        setCategories([
          ...(Array.isArray(exp) ? exp : []),
          ...(Array.isArray(inc) ? inc : []),
        ]);
      } catch {
        // Leave categories empty if unavailable
      }
    };
    loadCategories();
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const filteredCategories = categories.filter((c) => !c.type || c.type === type);

  const handleTypeChange = (nextType) => {
    setType(nextType);
    setCategoryId("");
    setFieldErrors((prev) => ({ ...prev, category_id: "" }));
  };

  const validate = () => {
    const errors = {};
    const amountErr = validateTransactionAmount(amount);
    if (amountErr) errors.amount = amountErr;
    if (!isRequired(categoryId)) errors.category_id = "Please choose a category.";
    if (!isRequired(description)) errors.description = "Description is required.";
    if (!isRequired(transactionDate)) errors.transaction_date = "Date is required.";
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError("");
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await createTransaction({
        category_id: Number(categoryId),
        type,
        amount: Number(amount),
        currency: "INR",
        description: description.trim(),
        notes: notes.trim(),
        transaction_date: transactionDate,
      });

      setAmount("");
      setCategoryId("");
      setDescription("");
      setNotes("");
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
      onClose();
    } catch (err) {
      setApiError(extractApiError(err, "Unable to save transaction."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-tx-title"
    >
      <div
        className="fixed inset-0"
        onClick={!isSubmitting ? onClose : undefined}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-sw-fade-up max-h-[92vh] flex flex-col">
        <div className="sw-gradient-header flex items-center justify-between px-5 py-4 text-white">
          <div>
            <h3 id="quick-add-tx-title" className="text-base font-bold">
              Add Transaction
            </h3>
            <p className="text-xs text-white/80">
              Record a new income or expense entry
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="overflow-y-auto p-5 space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        >
          <ErrorMessage message={apiError} />

          {/* Income / Expense Toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F5F7FA] dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => handleTypeChange("expense")}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                type === "expense"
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
                type === "income"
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
                htmlFor="quick-amount"
                className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
              >
                Amount (₹)
              </label>
              <input
                id="quick-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setFieldErrors((p) => ({ ...p, amount: "" }));
                }}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-base font-bold text-[#202633] dark:text-white focus:border-[#2864F0] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2864F0]/20"
              />
              {fieldErrors.amount ? (
                <p className="mt-1 text-xs text-[#F05A36]">{fieldErrors.amount}</p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="quick-date"
                className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
              >
                Date
              </label>
              <input
                id="quick-date"
                type="date"
                value={transactionDate}
                onChange={(e) => {
                  setTransactionDate(e.target.value);
                  setFieldErrors((p) => ({ ...p, transaction_date: "" }));
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm font-medium text-[#202633] dark:text-white focus:border-[#2864F0] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2864F0]/20"
              />
              {fieldErrors.transaction_date ? (
                <p className="mt-1 text-xs text-[#F05A36]">
                  {fieldErrors.transaction_date}
                </p>
              ) : null}
            </div>
          </div>

          {/* Category Visual Picker */}
          <div>
            <label
              htmlFor="quick-category"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Category
            </label>
            {filteredCategories.length > 0 ? (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-40 overflow-y-auto p-0.5">
                {filteredCategories.map((cat) => {
                  const selected = String(cat.id) === String(categoryId);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setCategoryId(String(cat.id));
                        setFieldErrors((p) => ({ ...p, category_id: "" }));
                      }}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition-all active:scale-95 ${
                        selected
                          ? "border-[#2864F0] bg-[#2864F0]/8 ring-2 ring-[#2864F0]/20"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 hover:border-slate-300"
                      }`}
                    >
                      <CategoryIcon name={cat.name} color={cat.color} size="sm" />
                      <span className="w-full truncate text-[11px] font-semibold text-[#202633] dark:text-slate-200">
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <select
                id="quick-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm"
              >
                <option value="">No categories loaded</option>
              </select>
            )}
            {fieldErrors.category_id ? (
              <p className="mt-1 text-xs text-[#F05A36]">
                {fieldErrors.category_id}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="quick-description"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Description
            </label>
            <input
              id="quick-description"
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setFieldErrors((p) => ({ ...p, description: "" }));
              }}
              placeholder="e.g., Groceries, Coffee, Salary"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:border-[#2864F0] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2864F0]/20"
            />
            {fieldErrors.description ? (
              <p className="mt-1 text-xs text-[#F05A36]">
                {fieldErrors.description}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="quick-notes"
              className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
            >
              Notes <span className="font-normal">(optional)</span>
            </label>
            <input
              id="quick-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any extra context"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:border-[#2864F0] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2864F0]/20"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#2864F0] py-3 text-sm font-bold text-white shadow-md shadow-[#2864F0]/30 hover:bg-[#3978F6] active:scale-[0.99] disabled:opacity-60 transition-all"
          >
            {isSubmitting ? "Saving Transaction..." : "Save Transaction"}
          </button>
        </form>
      </div>
    </div>
  );
}
