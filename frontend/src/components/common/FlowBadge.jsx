import { ArrowDownLeft, ArrowUpRight } from "lucide-react";

/**
 * Compact Inflow / Outflow micro-tag pill for consistent financial direction styling.
 */
export default function FlowBadge({
  type = "expense",
  surface = "light",
  label,
  className = "",
}) {
  const isIncome = type === "income";
  const text = label || (isIncome ? "Inflow" : "Outflow");

  const palette =
    surface === "dark"
      ? isIncome
        ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
        : "bg-rose-500/20 text-rose-300 border-rose-400/30"
      : isIncome
      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
      : "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25";

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap ${palette} ${className}`.trim()}
    >
      {isIncome ? (
        <ArrowDownLeft className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      ) : (
        <ArrowUpRight className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      )}
      <span>{text}</span>
    </span>
  );
}
