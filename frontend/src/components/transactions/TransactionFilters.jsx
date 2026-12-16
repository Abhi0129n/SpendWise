import { useState } from "react";
import { ChevronDown, RotateCcw, Search, SlidersHorizontal } from "lucide-react";

export default function TransactionFilters({
  filters,
  categories = [],
  onFilterChange,
  onReset,
}) {
  const [isExpanded, setIsExpanded] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    onFilterChange({
      ...filters,
      [name]: value,
      offset: 0,
    });
  };

  const handleTypePill = (nextType) => {
    onFilterChange({
      ...filters,
      type: nextType,
      offset: 0,
    });
  };

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.category_id ||
      filters.type ||
      filters.start_date ||
      filters.end_date
  );

  return (
    <div className="space-y-2.5">
      {/* Compact Filter Toggle Row */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          aria-controls="transaction-filters-panel"
          className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold shadow-xs transition-all active:scale-[0.98] ${
            isExpanded || hasActiveFilters
              ? "border-[#10B981]/40 bg-white dark:bg-[#131C31] text-[#16253B] dark:text-white"
              : "border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] text-[#64748B] dark:text-slate-300 hover:text-[#16253B] dark:hover:text-white"
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#10B981]" />
          <span>Filter</span>
          {hasActiveFilters ? (
            <span
              className="h-2 w-2 rounded-full bg-[#10B981]"
              aria-label="Filters active"
            />
          ) : null}
          <ChevronDown
            className={`h-3.5 w-3.5 text-[#64748B] transition-transform duration-200 ${
              isExpanded ? "rotate-180" : ""
            }`}
          />
        </button>

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-semibold text-[#64748B] hover:text-[#10B981] transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        ) : null}
      </div>

      {/* Smoothly Collapsible Filter Panel */}
      <div
        id="transaction-filters-panel"
        className={`grid transition-all duration-200 ease-out ${
          isExpanded
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0 pointer-events-none"
        }`}
      >
        <div className="overflow-hidden">
          <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 sm:p-5 shadow-xs space-y-3.5">
            <div className="inline-flex rounded-xl bg-[#F5F7FA] dark:bg-slate-800 p-1">
              {[
                { value: "", label: "All" },
                { value: "expense", label: "Expenses" },
                { value: "income", label: "Income" },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => handleTypePill(opt.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    filters.type === opt.value
                      ? "bg-[#10B981] text-white shadow-xs"
                      : "text-[#64748B] hover:text-[#16253B] dark:hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  name="search"
                  value={filters.search}
                  onChange={handleInputChange}
                  placeholder="Search description..."
                  aria-label="Search by description"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 py-2.5 pl-10 pr-3 text-sm text-[#16253B] dark:text-white placeholder:text-[#64748B] focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                />
              </div>

              <div>
                <select
                  name="category_id"
                  value={filters.category_id}
                  onChange={handleInputChange}
                  aria-label="Filter by category"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <input
                  type="date"
                  name="start_date"
                  value={filters.start_date}
                  onChange={handleInputChange}
                  aria-label="Start date"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                />
              </div>

              <div>
                <input
                  type="date"
                  name="end_date"
                  value={filters.end_date}
                  onChange={handleInputChange}
                  aria-label="End date"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-800/70 px-3.5 py-2.5 text-sm text-[#16253B] dark:text-white focus:border-[#10B981] focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
