import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Plus } from "lucide-react";
import ConfirmDialog from "../components/common/ConfirmDialog";
import ErrorMessage from "../components/common/ErrorMessage";
import TransactionFilters from "../components/transactions/TransactionFilters";
import TransactionForm from "../components/transactions/TransactionForm";
import TransactionTable from "../components/transactions/TransactionTable";
import { extractApiError } from "../services/api";
import {
  createTransaction,
  deleteTransaction,
  getCategories,
  getTransactions,
  updateTransaction,
} from "../services/transactionService";
import { formatCurrency } from "../utils/currencyFormatter";

const INITIAL_FILTERS = {
  search: "",
  category_id: "",
  type: "",
  start_date: "",
  end_date: "",
  limit: 100,
  offset: 0,
};

export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [showForm, setShowForm] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const [expenseCats, incomeCats] = await Promise.all([
        getCategories("expense"),
        getCategories("income"),
      ]);
      const combined = [
        ...(Array.isArray(expenseCats) ? expenseCats : []),
        ...(Array.isArray(incomeCats) ? incomeCats : []),
      ];
      setCategories(combined);
    } catch {
      // Categories errors will be surfaced if transactions fail
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setIsLoading(true);
    setListError("");
    try {
      const data = await getTransactions(filters);
      const items = Array.isArray(data) ? data : data?.items || [];
      setTransactions(items);
    } catch (err) {
      setListError(
        extractApiError(err, "Unable to load transactions right now.")
      );
      setTransactions([]);
    } finally {
      setIsLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadTransactions();
    const handleRefresh = () => loadTransactions();
    window.addEventListener("spendwise:transactions-updated", handleRefresh);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleRefresh);
    };
  }, [loadTransactions]);

  const categoriesById = useMemo(() => {
    const map = {};
    for (const cat of categories) {
      map[cat.id] = cat;
    }
    return map;
  }, [categories]);

  const summaryTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      const amt = Number(tx.amount || 0);
      if (tx.type === "income") income += amt;
      else expense += amt;
    }
    return { income, expense, net: income - expense };
  }, [transactions]);

  const handleFormSubmit = async (payload) => {
    setIsSubmitting(true);
    setFormError("");
    setSuccessMessage("");
    try {
      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, payload);
        setSuccessMessage("Transaction updated successfully.");
        setEditingTransaction(null);
        setShowForm(false);
      } else {
        await createTransaction(payload);
        setSuccessMessage("Transaction added successfully.");
      }
      await loadTransactions();
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
      return true;
    } catch (err) {
      setFormError(
        extractApiError(err, "Unable to save transaction. Please try again.")
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setListError("");
    setSuccessMessage("");
    try {
      await deleteTransaction(deleteTarget.id);
      if (editingTransaction?.id === deleteTarget.id) {
        setEditingTransaction(null);
      }
      setDeleteTarget(null);
      setSuccessMessage("Transaction deleted successfully.");
      await loadTransactions();
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
    } catch (err) {
      setListError(extractApiError(err, "Unable to delete transaction."));
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const isFormExpanded = showForm || Boolean(editingTransaction);

  return (
    <div className="space-y-5">
      {/* Blue Gradient Header */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Transactions
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-white/85">
              Review, filter, and manage your income and expenses
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (editingTransaction) {
                setEditingTransaction(null);
                setShowForm(false);
              } else {
                setShowForm((prev) => !prev);
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto rounded-2xl bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#2864F0] shadow-xs hover:bg-white/90 active:scale-95 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>{isFormExpanded ? "Hide Form" : "New Entry"}</span>
            {isFormExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl bg-white/12 p-3.5 backdrop-blur-xs border border-white/15">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-white/80">Income</p>
            <p className="mt-0.5 text-sm sm:text-lg font-bold text-[#9ef0d2] truncate">
              +{formatCurrency(summaryTotals.income)}
            </p>
          </div>
          <div className="min-w-0 border-l border-white/20 pl-2.5 sm:pl-4">
            <p className="text-[11px] font-medium text-white/80">Expenses</p>
            <p className="mt-0.5 text-sm sm:text-lg font-bold text-[#ffd0c4] truncate">
              -{formatCurrency(summaryTotals.expense)}
            </p>
          </div>
          <div className="min-w-0 border-l border-white/20 pl-2.5 sm:pl-4">
            <p className="text-[11px] font-medium text-white/80">Entries</p>
            <p className="mt-0.5 text-sm sm:text-lg font-bold text-white truncate">
              {transactions.length}
            </p>
          </div>
        </div>
      </section>

      {successMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-[#20B887]/30 bg-[#20B887]/10 px-4 py-3 text-sm font-semibold text-[#13855f] dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#20B887]" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      {isFormExpanded ? (
        <TransactionForm
          key={editingTransaction?.id ?? "new"}
          categories={categories}
          editingTransaction={editingTransaction}
          onCancelEdit={() => {
            setEditingTransaction(null);
            setShowForm(false);
            setFormError("");
          }}
          onSubmit={handleFormSubmit}
          isSubmitting={isSubmitting}
          apiError={formError}
        />
      ) : null}

      <TransactionFilters
        filters={filters}
        categories={categories}
        onFilterChange={setFilters}
        onReset={() => setFilters(INITIAL_FILTERS)}
      />

      <ErrorMessage message={listError} onRetry={loadTransactions} />

      <TransactionTable
        transactions={transactions}
        categoriesById={categoriesById}
        isLoading={isLoading}
        onEdit={(tx) => {
          setEditingTransaction(tx);
          setShowForm(true);
          setFormError("");
          setSuccessMessage("");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onDeleteRequest={(tx) => setDeleteTarget(tx)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Transaction"
        message={`Are you sure you want to delete "${
          deleteTarget?.description || "this transaction"
        }"? This action cannot be undone.`}
        confirmLabel="Delete"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
