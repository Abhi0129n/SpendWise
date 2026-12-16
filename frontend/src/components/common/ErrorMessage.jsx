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
      className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-[#F05A36]/30 bg-[#F05A36]/10 px-4 py-3 text-sm text-[#b93818] dark:text-rose-300 ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="h-5 w-5 shrink-0 text-[#F05A36] mt-0.5" />
        <p className="leading-relaxed">{message}</p>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="self-start sm:self-auto shrink-0 rounded-xl border border-[#F05A36]/40 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#F05A36] hover:bg-[#F05A36]/10 transition-colors"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
