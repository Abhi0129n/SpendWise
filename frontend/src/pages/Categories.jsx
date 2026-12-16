import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Plus, Sparkles, Trash2, X } from "lucide-react";
import CategoryIcon, {
  resolveCategoryMeta,
} from "../components/common/CategoryIcon";
import ConfirmDialog from "../components/common/ConfirmDialog";
import ErrorMessage from "../components/common/ErrorMessage";
import FlowBadge from "../components/common/FlowBadge";
import LoadingSpinner from "../components/common/LoadingSpinner";
import { extractApiError } from "../services/api";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getTransactions,
} from "../services/transactionService";
import { CATEGORY_COLOR_PALETTE } from "../theme/colors";
import { formatSignedCurrency } from "../utils/currencyFormatter";

const SUGGESTED_CATEGORIES = [
  { name: "Home", type: "expense" },
  { name: "Food & Drink", type: "expense" },
  { name: "Shopping", type: "expense" },
  { name: "Trips", type: "expense" },
  { name: "Transport", type: "expense" },
  { name: "Health & Beauty", type: "expense" },
  { name: "Sport", type: "expense" },
  { name: "Kids", type: "expense" },
  { name: "Education", type: "expense" },
  { name: "Entertainment", type: "expense" },
  { name: "Bills & Utilities", type: "expense" },
  { name: "Other", type: "expense" },
];

export default function Categories() {
  const [activeTab, setActiveTab] = useState("expense");
  const [allCategories, setAllCategories] = useState([]);
  const [allTransactions, setAllTransactions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState("expense");
  const [formColor, setFormColor] = useState(CATEGORY_COLOR_PALETTE[0]);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const [catData, txData] = await Promise.all([
        getCategories(),
        getTransactions({ limit: 200 }).catch(() => []),
      ]);
      setAllCategories(Array.isArray(catData) ? catData : []);
      setAllTransactions(Array.isArray(txData) ? txData : txData?.items || []);
    } catch (err) {
      setError(extractApiError(err, "Unable to load categories right now."));
      setAllCategories([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const handleRefresh = () => loadData();
    window.addEventListener("spendwise:transactions-updated", handleRefresh);
    return () => {
      window.removeEventListener("spendwise:transactions-updated", handleRefresh);
    };
  }, [loadData]);

  // Genuinely new user: zero transactions recorded AND zero custom categories created
  const isNewUser = useMemo(() => {
    const hasCustomCategory = allCategories.some((c) => !c.is_default);
    const hasTransactions = allTransactions.length > 0;
    return !hasCustomCategory && !hasTransactions;
  }, [allCategories, allTransactions]);

  const tabTransactions = useMemo(
    () => allTransactions.filter((tx) => tx.type === activeTab),
    [allTransactions, activeTab]
  );

  const statsByCategoryId = useMemo(() => {
    const map = {};
    for (const tx of tabTransactions) {
      if (!tx.category_id) continue;
      if (!map[tx.category_id]) {
        map[tx.category_id] = { total: 0, count: 0 };
      }
      map[tx.category_id].total += Number(tx.amount || 0);
      map[tx.category_id].count += 1;
    }
    return map;
  }, [tabTransactions]);

  const totalTabAmount = useMemo(
    () =>
      tabTransactions.reduce((sum, tx) => sum + Number(tx.amount || 0), 0),
    [tabTransactions]
  );

  // For existing users: show ONLY categories with actual spending (> 0), sorted DESCENDING
  const activeSpendingCategories = useMemo(() => {
    return allCategories
      .filter((cat) => cat.type === activeTab)
      .map((cat) => ({
        ...cat,
        stats: statsByCategoryId[cat.id] || { total: 0, count: 0 },
      }))
      .filter((cat) => cat.stats.total > 0)
      .sort((a, b) => b.stats.total - a.stats.total);
  }, [allCategories, activeTab, statsByCategoryId]);

  const openCreateModal = (preset = null) => {
    setFormName(preset?.name || "");
    setFormType(preset?.type || activeTab);
    setFormColor(
      preset
        ? resolveCategoryMeta(preset.name).color
        : CATEGORY_COLOR_PALETTE[0]
    );
    setFormError("");
    setModalOpen(true);
  };

  const handleSelectSuggested = async (suggested) => {
    const alreadySeeded = allCategories.some(
      (c) =>
        c.name.toLowerCase() === suggested.name.toLowerCase() &&
        c.type === suggested.type
    );
    if (alreadySeeded) {
      setSuccessMessage(
        `"${suggested.name}" is already ready to use when adding a transaction.`
      );
      return;
    }
    openCreateModal(suggested);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formName.trim()) {
      setFormError("Category name is required.");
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
      setSuccessMessage(`Category "${formName.trim()}" added.`);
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="sw-gradient-header rounded-3xl p-5 sm:p-6 text-white shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              Categories
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-white/85">
              {isNewUser
                ? "Pick starter categories or add your own"
                : "Ranked from highest to lowest spending"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => openCreateModal(null)}
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto rounded-2xl bg-[#10B981] px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-[#059669] active:scale-95 transition-all"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </button>
        </div>

        {/* Income / Expenses Tab Selector & Summary */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-white/10 p-3.5 backdrop-blur-xs border border-white/15">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/12 p-1 sm:w-64">
            <button
              type="button"
              onClick={() => {
                setActiveTab("expense");
                setSuccessMessage("");
              }}
              className={`rounded-lg py-1.5 text-xs font-bold transition-all ${
                activeTab === "expense"
                  ? "bg-[#10B981] text-white shadow-xs"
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
                  ? "bg-[#10B981] text-white shadow-xs"
                  : "text-white/85 hover:text-white"
              }`}
            >
              Income
            </button>
          </div>

          <div className="text-left sm:text-right">
            <div className="flex items-center sm:justify-end gap-1.5">
              <p className="text-[11px] font-medium text-white/80">
                Total {activeTab === "expense" ? "Expenses" : "Income"}
              </p>
              <FlowBadge type={activeTab} surface="dark" />
            </div>
            <p
              className={`mt-0.5 text-lg font-extrabold ${
                activeTab === "expense" ? "text-rose-300" : "text-emerald-300"
              }`}
            >
              {formatSignedCurrency(totalTabAmount, activeTab)}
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

      <ErrorMessage message={error} onRetry={loadData} />

      {isLoading ? (
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] py-12 shadow-xs">
          <LoadingSpinner label="Loading categories..." />
        </div>
      ) : (
        <>
          {/* Suggested Categories — Displayed ONLY for genuinely new users */}
          {isNewUser ? (
            <section className="rounded-3xl border border-[#10B981]/30 bg-white dark:bg-[#131C31] p-5 shadow-xs">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="h-4 w-4 text-[#10B981]" />
                <h2 className="text-base font-bold text-[#16253B] dark:text-white">
                  Suggested Categories
                </h2>
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Get started quickly with these popular categories. This guide
                hides automatically once you record your first transaction.
              </p>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {SUGGESTED_CATEGORIES.map((item) => {
                  const { color } = resolveCategoryMeta(item.name);
                  return (
                    <button
                      key={item.name}
                      type="button"
                      onClick={() => handleSelectSuggested(item)}
                      className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/60 p-3 text-left hover:border-[#10B981] active:scale-[0.98] transition-all"
                    >
                      <CategoryIcon name={item.name} color={color} size="sm" />
                      <span className="truncate text-xs font-bold text-[#16253B] dark:text-slate-200">
                        {item.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Existing Users: Only categories with actual spending, sorted DESC */}
          {activeSpendingCategories.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] p-10 text-center">
              <p className="text-sm font-semibold text-[#16253B] dark:text-white">
                No {activeTab} categories with recorded activity yet.
              </p>
              <p className="mt-1 text-xs text-[#64748B] dark:text-slate-400">
                Categories appear here automatically sorted from highest to
                lowest once you log a {activeTab} transaction.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeSpendingCategories.map((cat, index) => {
                const sharePct =
                  totalTabAmount > 0
                    ? (cat.stats.total / totalTabAmount) * 100
                    : 0;
                const resolvedColor =
                  cat.color || resolveCategoryMeta(cat.name).color;

                return (
                  <div
                    key={cat.id}
                    className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 sm:p-5 shadow-xs hover:shadow-md transition-all"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryIcon
                          name={cat.name}
                          color={resolvedColor}
                          size="lg"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F5F7FA] dark:bg-slate-800 px-1.5 text-[10px] font-bold text-[#64748B]">
                              #{index + 1}
                            </span>
                            <h3 className="truncate text-base font-bold text-[#16253B] dark:text-white">
                              {cat.name}
                            </h3>
                          </div>
                          <p className="mt-0.5 text-xs text-[#64748B] dark:text-slate-400">
                            {cat.stats.count}{" "}
                            {cat.stats.count === 1
                              ? "transaction"
                              : "transactions"}{" "}
                            · {sharePct.toFixed(0)}% of {activeTab}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex flex-col items-end gap-1 text-right">
                          <span
                            className={`text-base sm:text-lg font-extrabold whitespace-nowrap ${
                              activeTab === "expense"
                                ? "text-[#E53935]"
                                : "text-[#10B981]"
                            }`}
                          >
                            {formatSignedCurrency(cat.stats.total, activeTab)}
                          </span>
                          <FlowBadge type={activeTab} />
                        </div>
                        {!cat.is_default ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cat)}
                            aria-label={`Delete ${cat.name}`}
                            className="rounded-xl p-1.5 text-[#64748B] hover:bg-[#E53935]/10 hover:text-[#E53935] transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F5F7FA] dark:bg-slate-800">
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
        </>
      )}

      {/* Add Category Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131C31] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-sw-fade-up">
            <div className="sw-gradient-header flex items-center justify-between px-5 py-4 text-white">
              <h3 className="text-base font-bold">Add Custom Category</h3>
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
                  className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5"
                >
                  Category Name
                </label>
                <input
                  id="cat-name"
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Subscriptions, Pet Care"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:border-[#10B981] focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1.5">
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
                          ? "bg-[#10B981] text-white shadow-xs"
                          : "text-[#64748B]"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                  Color Badge
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {CATEGORY_COLOR_PALETTE.slice(0, 8).map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setFormColor(swatch)}
                      aria-label={`Select color ${swatch}`}
                      className={`h-8 w-8 rounded-full transition-transform ${
                        formColor === swatch
                          ? "scale-110 ring-2 ring-offset-2 ring-[#10B981]"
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
                className="w-full rounded-2xl bg-[#10B981] py-3 text-sm font-bold text-white shadow-md shadow-[#10B981]/25 hover:bg-[#059669] disabled:opacity-60 transition-all"
              >
                {isSubmitting ? "Saving..." : "Create Category"}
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
