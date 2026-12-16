import { AlertCircle } from "lucide-react";

export default function ErrorMessage({
  message,
  onRetry,
  className = "",
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[#E53935]/30 bg-[#E53935]/10 px-4 py-3 text-sm text-[#C62828] dark:text-red-300 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="h-5 w-5 shrink-0 text-[#E53935] mt-0.5" />
        <p className="leading-relaxed">{message}</p>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="self-start sm:self-auto shrink-0 rounded-xl border border-[#E53935]/40 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#E53935] hover:bg-[#E53935]/10 transition-colors"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
