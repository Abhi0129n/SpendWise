import { formatCurrency } from "../../utils/currencyFormatter";

const VARIANT_STYLES = {
  income: {
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    iconWrap: "bg-emerald-100 text-emerald-700",
    amount: "text-emerald-700",
  },
  expense: {
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    iconWrap: "bg-rose-100 text-rose-700",
    amount: "text-rose-700",
  },
  savings: {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    iconWrap: "bg-slate-900 text-white",
    amount: "text-slate-900",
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
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className={`mt-2 text-2xl font-bold tracking-tight ${styles.amount}`}>
            {formatCurrency(amount, { currency })}
          </p>
        </div>
        {Icon ? (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${styles.iconWrap}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
      {subtitle ? (
        <p className="mt-3 text-xs font-medium text-slate-500">{subtitle}</p>
      ) : null}
    </div>
  );
}
