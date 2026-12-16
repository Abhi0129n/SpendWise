import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import ConfirmDialog from "../components/common/ConfirmDialog";
import ErrorMessage from "../components/common/ErrorMessage";
import FlowBadge from "../components/common/FlowBadge";
import TransactionFilters from "../components/transactions/TransactionFilters";
import TransactionForm from "../components/transactions/TransactionForm";
import TransactionTable from "../components/transactions/TransactionTable";
import { extractApiError } from "../services/api";
import {
  deleteTransaction,
  getCategories,
  getTransactions,
  updateTransaction,
} from "../services/transactionService";
import { formatSignedCurrency } from "../utils/currencyFormatter";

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
    return { income, expense };
  }, [transactions]);

  const handleEditSubmit = async (payload) => {
    if (!editingTransaction) return false;
    setIsSubmitting(true);
    setFormError("");
    setSuccessMessage("");
    try {
      await updateTransaction(editingTransaction.id, payload);
      setSuccessMessage("Transaction updated successfully.");
      setEditingTransaction(null);
      await loadTransactions();
      window.dispatchEvent(new Event("spendwise:transactions-updated"));
      return true;
    } catch (err) {
      setFormError(
        extractApiError(err, "Unable to update transaction. Please try again.")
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

  return (
    <div className="space-y-5">
      {/* Summary Header (New Entry removed — use central floating + button) */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">
            Transactions
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-white/85">
            Search, filter, and review your complete transaction history
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs border border-white/15">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1">
              <p className="text-[11px] font-medium text-white/80">Income</p>
              <FlowBadge type="income" surface="dark" className="hidden sm:inline-flex" />
            </div>
            <p className="mt-0.5 text-sm sm:text-lg font-bold text-[#34D399] truncate">
              {formatSignedCurrency(summaryTotals.income, "income")}
            </p>
          </div>
          <div className="min-w-0 border-l border-white/20 pl-2.5 sm:pl-4">
            <div className="flex flex-wrap items-center gap-1">
              <p className="text-[11px] font-medium text-white/80">Expenses</p>
              <FlowBadge type="expense" surface="dark" className="hidden sm:inline-flex" />
            </div>
            <p className="mt-0.5 text-sm sm:text-lg font-bold text-[#FF8A80] truncate">
              {formatSignedCurrency(summaryTotals.expense, "expense")}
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
          className="flex items-center gap-2 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-sm font-semibold text-[#059669] dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
          <span>{successMessage}</span>
        </div>
      ) : null}

      {/* Edit Form shown only when editing an existing transaction */}
      {editingTransaction ? (
        <TransactionForm
          key={editingTransaction.id}
          categories={categories}
          editingTransaction={editingTransaction}
          onCancelEdit={() => {
            setEditingTransaction(null);
            setFormError("");
          }}
          onSubmit={handleEditSubmit}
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
