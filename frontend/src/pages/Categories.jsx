import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Pencil, Plus, Trash2, X } from "lucide-react";
import CategoryIcon, {
  resolveCategoryMeta,
} from "../components/common/CategoryIcon";
import ConfirmDialog from "../components/common/ConfirmDialog";
import ErrorMessage from "../components/common/ErrorMessage";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { extractApiError } from "../services/api";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getTransactions,
} from "../services/transactionService";
import { formatCurrency } from "../utils/currencyFormatter";

const COLOR_SWATCHES = [
  "#2864F0",
  "#20B887",
  "#F05A36",
  "#9847E8",
  "#F2B51D",
  "#16A34A",
  "#39BBD6",
  "#4B5563",
];

const REFERENCE_EXPENSE_CATEGORIES = [
  "Home",
  "Food & Drink",
  "Shopping",
  "Trips",
  "Transport",
  "Health & Beauty",
  "Sport",
  "Kids",
  "Education",
  "Entertainment",
  "Bills & Utilities",
  "Other",
];

export default function Categories() {
  const [activeTab, setActiveTab] = useState("expense");
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("expense");
  const [formColor, setFormColor] = useState("#2864F0");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [catData, txData] = await Promise.all([
        getCategories(activeTab),
        getTransactions({ type: activeTab, limit: 200 }).catch(() => []),
      ]);
      setCategories(Array.isArray(catData) ? catData : []);
      setTransactions(Array.isArray(txData) ? txData : txData?.items || []);
    } catch (err) {
      setError(extractApiError(err, "Unable to load categories right now."));
      setCategories([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadData();
    const handleRefresh = () => loadData();
    window.addEventListener("spendwise:transactions-updated", handleRefresh);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleRefresh);
    };
  }, [loadData]);

  const statsByCategoryId = useMemo(() => {
    const map = {};
    for (const tx of transactions) {
      if (!tx.category_id) continue;
      if (!map[tx.category_id]) {
        map[tx.category_id] = { total: 0, count: 0 };
      }
      map[tx.category_id].total += Number(tx.amount || 0);
      map[tx.category_id].count += 1;
    }
    return map;
  }, [transactions]);

  const totalTabAmount = useMemo(
    () =>
      transactions.reduce((sum, tx) => sum + Number(tx.amount || 0), 0),
    [transactions]
  );

  const openCreateModal = () => {
    setEditingCategory(null);
    setFormName("");
    setFormType(activeTab);
    setFormColor("#2864F0");
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (cat) => {
    setEditingCategory(cat);
    setFormName(cat.name);
    setFormType(cat.type);
    setFormColor(cat.color || resolveCategoryMeta(cat.name).color);
    setFormError("");
    setModalOpen(true);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formName.trim()) {
      setFormError("Category name is required.");
      return;
    }

    if (editingCategory) {
      setFormError(
        "Editing existing categories requires a backend PUT /api/categories/{id} endpoint, which is not yet implemented."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await createCategory({
        name: formName.trim(),
        type: formType,
        color: formColor,
      });
      setModalOpen(false);
      setSuccessMessage(`Category "${formName.trim()}" created successfully.`);
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, "Unable to create category."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setError("");
    try {
      await deleteCategory(deleteTarget.id);
      setSuccessMessage(`Category "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, "Unable to delete category."));
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const missingSuggested = useMemo(() => {
    if (activeTab !== "expense") return [];
    const existingLower = new Set(
      categories.map((c) => c.name.toLowerCase())
    );
    return REFERENCE_EXPENSE_CATEGORIES.filter(
      (name) => !existingLower.has(name.toLowerCase())
    );
  }, [activeTab, categories]);

  return (
    <div className="space-y-5">
      {/* Blue Gradient Header */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Categories
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-white/85">
              Organize your spending &amp; income sources visually
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto rounded-2xl bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#2864F0] shadow-xs hover:bg-white/90 active:scale-95 transition-all"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </button>
        </div>

        {/* Income / Expenses Tab Selector & Summary */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-white/12 p-3.5 backdrop-blur-xs border border-white/15">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/15 p-1 sm:w-64">
            <button
              type="button"
              onClick={() => {
                setActiveTab("expense");
                setSuccessMessage("");
              }}
              className={`rounded-lg py-1.5 text-xs font-bold transition-all ${
                activeTab === "expense"
                  ? "bg-white text-[#2864F0] shadow-xs"
                  : "text-white/85 hover:text-white"
              }`}
            >
              Expenses
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("income");
                setSuccessMessage("");
              }}
              className={`rounded-lg py-1.5 text-xs font-bold transition-all ${
                activeTab === "income"
                  ? "bg-white text-[#2864F0] shadow-xs"
                  : "text-white/85 hover:text-white"
              }`}
            >
              Income
            </button>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-[11px] font-medium text-white/80">
              Total {activeTab === "expense" ? "Expenses" : "Income"} Tracked
            </p>
            <p className="text-lg font-extrabold">
              {formatCurrency(totalTabAmount)}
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

      <ErrorMessage message={error} onRetry={loadData} />

      {isLoading ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] py-12 shadow-xs">
          <LoadingSpinner label="Loading categories..." />
        </div>
      ) : categories.length === 0 && !error ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] p-10 text-center">
          <p className="text-sm font-semibold text-[#202633] dark:text-white">
            No {activeTab} categories found.
          </p>
          <p className="mt-1 text-xs text-[#8A93A2]">
            Tap &ldquo;Add Category&rdquo; above to create one.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const stats = statsByCategoryId[cat.id] || { total: 0, count: 0 };
            const sharePct =
              totalTabAmount > 0 ? (stats.total / totalTabAmount) * 100 : 0;
            const resolvedColor =
              cat.color || resolveCategoryMeta(cat.name).color;

            return (
              <div
                key={cat.id}
                className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 sm:p-5 shadow-xs hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CategoryIcon
                      name={cat.name}
                      color={resolvedColor}
                      size="lg"
                    />
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-[#202633] dark:text-white">
                        {cat.name}
                      </h3>
                      <p className="text-xs text-[#8A93A2] dark:text-slate-400">
                        {stats.count}{" "}
                        {stats.count === 1 ? "transaction" : "transactions"}
                        {cat.is_default ? " · Default" : " · Custom"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(cat)}
                      aria-label={`Edit ${cat.name}`}
                      className="rounded-xl p-1.5 text-[#8A93A2] hover:bg-[#F5F7FA] dark:hover:bg-slate-800 hover:text-[#2864F0] transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    {!cat.is_default ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(cat)}
                        aria-label={`Delete ${cat.name}`}
                        className="rounded-xl p-1.5 text-[#8A93A2] hover:bg-[#F05A36]/10 hover:text-[#F05A36] transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-lg font-extrabold text-[#202633] dark:text-white">
                    {formatCurrency(stats.total)}
                  </span>
                  <span className="text-xs font-semibold text-[#8A93A2]">
                    {sharePct.toFixed(0)}% of {activeTab}
                  </span>
                </div>

                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#F5F7FA] dark:bg-slate-800">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.max(0, sharePct))}%`,
                      backgroundColor: resolvedColor,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Add Preset Categories (if not yet created in DB) */}
      {missingSuggested.length > 0 ? (
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#202633] dark:text-white">
            Suggested Categories
          </h3>
          <p className="mt-0.5 text-xs text-[#8A93A2] dark:text-slate-400">
            Tap any preset to add it directly to your SpendWise categories
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {missingSuggested.map((presetName) => {
              const { color } = resolveCategoryMeta(presetName);
              return (
                <button
                  key={presetName}
                  type="button"
                  onClick={() => {
                    setEditingCategory(null);
                    setFormName(presetName);
                    setFormType("expense");
                    setFormColor(color);
                    setFormError("");
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/60 px-3 py-2 text-xs font-semibold text-[#202633] dark:text-slate-200 hover:border-[#2864F0] transition-colors"
                >
                  <CategoryIcon name={presetName} color={color} size="sm" />
                  <span>{presetName}</span>
                  <Plus className="h-3.5 w-3.5 text-[#2864F0]" />
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Add / Edit Category Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-sw-fade-up">
            <div className="sw-gradient-header flex items-center justify-between px-5 py-4 text-white">
              <h3 className="text-base font-bold">
                {editingCategory ? "Edit Category" : "Add Custom Category"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="p-5 space-y-4">
              <ErrorMessage message={formError} />

              <div>
                <label
                  htmlFor="cat-name"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5"
                >
                  Category Name
                </label>
                <input
                  id="cat-name"
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Subscriptions, Pet Care"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#202633] dark:text-white focus:border-[#2864F0] focus:outline-none focus:ring-2 focus:ring-[#2864F0]/20"
                />
              </div>

              {!editingCategory ? (
                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-1.5">
                    Type
                  </span>
                  <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#F5F7FA] dark:bg-slate-800 p-1">
                    {["expense", "income"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setFormType(t)}
                        className={`rounded-xl py-2 text-xs font-bold capitalize transition-all ${
                          formType === t
                            ? "bg-[#2864F0] text-white shadow-xs"
                            : "text-[#8A93A2]"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-[#8A93A2] mb-2">
                  Color Badge
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setFormColor(swatch)}
                      aria-label={`Select color ${swatch}`}
                      className={`h-8 w-8 rounded-full transition-transform ${
                        formColor === swatch
                          ? "scale-110 ring-2 ring-offset-2 ring-[#2864F0]"
                          : "hover:scale-105"
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-2xl bg-[#2864F0] py-3 text-sm font-bold text-white shadow-md shadow-[#2864F0]/25 hover:bg-[#3978F6] disabled:opacity-60 transition-all"
              >
                {isSubmitting
                  ? "Saving..."
                  : editingCategory
                  ? "Save Changes"
                  : "Create Category"}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Category"
        message={`Delete "${deleteTarget?.name}"? Existing transactions in this category will remain uncategorized.`}
        confirmLabel="Delete"
        isSubmitting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
