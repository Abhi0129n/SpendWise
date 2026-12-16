import { formatCurrency } from "../../utils/currencyFormatter";

const VARIANT_STYLES = {
  income: {
    iconWrap: "bg-[#20B887]/15 text-[#20B887]",
    amount: "text-[#20B887]",
    dot: "bg-[#20B887]",
  },
  expense: {
    iconWrap: "bg-[#F05A36]/15 text-[#F05A36]",
    amount: "text-[#F05A36]",
    dot: "bg-[#F05A36]",
  },
  savings: {
    iconWrap: "bg-[#2864F0]/15 text-[#2864F0]",
    amount: "text-[#202633] dark:text-white",
    dot: "bg-[#2864F0]",
  },
};

export default function KPICard({
  title,
  amount,
  subtitle,
  icon: Icon,
  variant = "savings",
  currency = "INR",
}) {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.savings;

  return (
    <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 sm:p-5 shadow-xs hover:shadow-md transition-all">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${styles.dot}`} />
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8A93A2] dark:text-slate-400">
              {title}
            </p>
          </div>
          <p
            className={`mt-2 text-xl sm:text-2xl font-bold tracking-tight truncate ${styles.amount}`}
          >
            {formatCurrency(amount, { currency })}
          </p>
        </div>
        {Icon ? (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${styles.iconWrap}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
      {subtitle ? (
        <p className="mt-2.5 text-xs font-medium text-[#8A93A2] dark:text-slate-400">
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}
