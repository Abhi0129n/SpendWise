import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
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

const INITIAL_FILTERS = {
  search: "",
  category_id: "",
  type: "",
  start_date: "",
  end_date: "",
  limit: 50,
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
      // Categories error is surfaced cleanly if user tries to select or when list fails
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
  }, [loadTransactions]);

  const categoriesById = useMemo(() => {
    const map = {};
    for (const cat of categories) {
      map[cat.id] = cat;
    }
    return map;
  }, [categories]);

  const handleFormSubmit = async (payload) => {
    setIsSubmitting(true);
    setFormError("");
    setSuccessMessage("");
    try {
      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, payload);
        setSuccessMessage("Transaction updated successfully.");
        setEditingTransaction(null);
      } else {
        await createTransaction(payload);
        setSuccessMessage("Transaction added successfully.");
      }
      await loadTransactions();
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
    } catch (err) {
      setListError(extractApiError(err, "Unable to delete transaction."));
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Transactions Manager
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Add, edit, filter, and manage all your income and expense entries.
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

      <TransactionForm
        key={editingTransaction?.id ?? "new"}
        categories={categories}
        editingTransaction={editingTransaction}
        onCancelEdit={() => {
          setEditingTransaction(null);
          setFormError("");
        }}
        onSubmit={handleFormSubmit}
        isSubmitting={isSubmitting}
        apiError={formError}
      />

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
